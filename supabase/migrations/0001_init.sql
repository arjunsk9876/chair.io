-- chair.io initial schema. Access is enforced here with row-level security,
-- never only in the client.

create extension if not exists pgcrypto;

-- Conferences and membership ------------------------------------------------

create table conferences (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table committees (
  id uuid primary key default gen_random_uuid(),
  conference_id uuid not null references conferences on delete cascade,
  name text not null,
  type text not null check (type in ('general_assembly', 'specialized', 'crisis')),
  scoring_mode text not null default 'individual' check (scoring_mode in ('individual', 'shared')),
  doc_url text,
  created_at timestamptz not null default now()
);

-- Leadership sees a whole conference.
create table conference_leaders (
  conference_id uuid not null references conferences on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (conference_id, user_id)
);

-- Staff see the committees they are assigned to. A person can hold several roles.
create table committee_staff (
  committee_id uuid not null references committees on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in (
    'chair', 'vice_chair', 'tech', 'backroom', 'frontroom', 'crisis_director', 'helper'
  )),
  primary key (committee_id, user_id, role)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  email text not null,
  role text not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Roster, sessions, attendance ----------------------------------------------

create table delegations (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  name text not null,
  delegate_name text,
  school text,
  portfolio text,
  removed_at timestamptz,
  unique (committee_id, name)
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  label text not null,
  started_at timestamptz not null default now()
);

create table attendance (
  session_id uuid not null references sessions on delete cascade,
  delegation_id uuid not null references delegations on delete cascade,
  status text not null check (status in ('present', 'present_and_voting', 'absent')),
  updated_at timestamptz not null default now(),
  primary key (session_id, delegation_id)
);

-- Motions and votes ---------------------------------------------------------

create table motions (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  session_id uuid not null references sessions on delete cascade,
  proposer_id uuid references delegations,
  type text not null check (type in ('moderated', 'unmoderated', 'other')),
  duration_sec int,
  speaker_time_sec int,
  sort_order int not null default 0,
  status text not null default 'proposed'
    check (status in ('proposed', 'voting', 'passed', 'failed', 'not_voted')),
  resolution_url text,
  created_at timestamptz not null default now()
);

-- Corrections insert a new row pointing at the one they replace, so history survives.
create table vote_tallies (
  id uuid primary key default gen_random_uuid(),
  motion_id uuid not null references motions on delete cascade,
  votes_for int not null,
  votes_against int not null,
  abstain int not null,
  present_and_voting int not null,
  denominator int generated always as (present_and_voting - abstain) stored,
  corrected_from uuid references vote_tallies,
  entered_by uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now()
);

-- Activities, queues, clock -------------------------------------------------

create table activities (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  motion_id uuid unique references motions, -- one caucus per passed motion
  kind text not null check (kind in ('moderated', 'unmoderated', 'general_speakers', 'other')),
  title text not null,
  slot_count int,
  speaker_time_sec int,
  extended_sec int not null default 0,
  created_at timestamptz not null default now()
);

create table queue_entries (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references activities on delete cascade,
  slot int not null,
  delegation_id uuid not null references delegations,
  spoken boolean not null default false,
  skipped boolean not null default false,
  unique (activity_id, delegation_id)
);

create table clock_states (
  committee_id uuid primary key references committees on delete cascade,
  operator_id uuid references auth.users,
  speaker_name text,
  end_at timestamptz,
  remaining_ms int not null default 30000,
  running boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Scores and notes ----------------------------------------------------------

create table scores (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  activity_id uuid not null references activities on delete cascade,
  delegation_id uuid not null references delegations on delete cascade,
  author_id uuid not null default auth.uid() references auth.users,
  value numeric check (value is null or value between 0 and 10), -- null = blank
  note text,
  version int not null default 1, -- bumped on each edit for conflict detection
  updated_at timestamptz not null default now(),
  unique (activity_id, delegation_id, author_id)
);

create table award_decisions (
  committee_id uuid primary key references committees on delete cascade,
  body text not null default '',
  updated_by uuid references auth.users,
  updated_at timestamptz not null default now()
);

-- Crisis and GA pipeline ----------------------------------------------------

create table crisis_items (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  type text not null,
  delegation_id uuid references delegations,
  stage text not null default 'submitted',
  priority text not null default 'normal' check (priority in ('low', 'normal', 'urgent')),
  owner_id uuid references auth.users,
  decision text not null default 'pending'
    check (decision in ('pending', 'accepted', 'partially_accepted', 'declined')),
  text text not null,
  stage_entered_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table timeline_events (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  title text not null,
  arc text,
  details text,
  status text not null default 'planned' check (status in ('planned', 'ready', 'released', 'skipped')),
  sort_order int not null default 0
);

-- Audit and feed ------------------------------------------------------------

create table feed_entries (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  actor_id uuid not null default auth.uid() references auth.users,
  actor_role text not null,
  kind text not null check (kind in ('floor', 'pipeline', 'timeline', 'announcement')),
  text text not null,
  restricted_to_backroom boolean not null default false,
  created_at timestamptz not null default now()
);

create table change_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  actor_id uuid default auth.uid(),
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

-- Access helpers ------------------------------------------------------------

create or replace function has_committee_role(cid uuid, roles text[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from committee_staff s
    where s.committee_id = cid and s.user_id = auth.uid()
      and (roles is null or s.role = any (roles))
  ) or exists (
    select 1 from committees c
    join conference_leaders l on l.conference_id = c.conference_id
    where c.id = cid and l.user_id = auth.uid()
  );
$$;

-- Row-level security --------------------------------------------------------

alter table conferences enable row level security;
alter table committees enable row level security;
alter table conference_leaders enable row level security;
alter table committee_staff enable row level security;
alter table invitations enable row level security;
alter table delegations enable row level security;
alter table sessions enable row level security;
alter table attendance enable row level security;
alter table motions enable row level security;
alter table vote_tallies enable row level security;
alter table activities enable row level security;
alter table queue_entries enable row level security;
alter table clock_states enable row level security;
alter table scores enable row level security;
alter table award_decisions enable row level security;
alter table crisis_items enable row level security;
alter table timeline_events enable row level security;
alter table feed_entries enable row level security;
alter table change_log enable row level security;

create policy "leaders read conference" on conferences for select
  using (exists (select 1 from conference_leaders l where l.conference_id = conferences.id and l.user_id = auth.uid())
      or exists (select 1 from committees c where c.conference_id = conferences.id and has_committee_role(c.id)));

create policy "staff read committee" on committees for select using (has_committee_role(id));
create policy "staff read own membership" on committee_staff for select
  using (user_id = auth.uid() or has_committee_role(committee_id));

-- Tables any assigned staff member can read and write.
do $$
declare t text;
begin
  foreach t in array array['delegations', 'sessions', 'motions', 'activities', 'clock_states', 'timeline_events']
  loop
    execute format('create policy "staff all %1$s" on %1$I for all using (has_committee_role(committee_id)) with check (has_committee_role(committee_id))', t);
  end loop;
end $$;

create policy "staff all attendance" on attendance for all
  using (has_committee_role((select committee_id from sessions s where s.id = session_id)))
  with check (has_committee_role((select committee_id from sessions s where s.id = session_id)));

create policy "staff all tallies" on vote_tallies for all
  using (has_committee_role((select committee_id from motions m where m.id = motion_id)))
  with check (has_committee_role((select committee_id from motions m where m.id = motion_id)));

create policy "staff all queue" on queue_entries for all
  using (has_committee_role((select committee_id from activities a where a.id = activity_id)))
  with check (has_committee_role((select committee_id from activities a where a.id = activity_id)));

-- Scores: chairs and helpers write their own; chairs read all in their committee.
create policy "chairs read scores" on scores for select
  using (has_committee_role(committee_id, array['chair', 'vice_chair']) or author_id = auth.uid());
create policy "authors write scores" on scores for insert
  with check (author_id = auth.uid() and has_committee_role(committee_id, array['chair', 'vice_chair', 'helper']));
create policy "authors update scores" on scores for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());

create policy "chairs awards" on award_decisions for all
  using (has_committee_role(committee_id, array['chair', 'vice_chair']))
  with check (has_committee_role(committee_id, array['chair', 'vice_chair']));

-- Crisis notes: backroom, frontroom, crisis director and chairs only.
create policy "crisis staff items" on crisis_items for all
  using (has_committee_role(committee_id, array['chair', 'vice_chair', 'backroom', 'frontroom', 'crisis_director']))
  with check (has_committee_role(committee_id, array['chair', 'vice_chair', 'backroom', 'frontroom', 'crisis_director']));

create policy "staff read feed" on feed_entries for select
  using (has_committee_role(committee_id)
    and (not restricted_to_backroom
      or has_committee_role(committee_id, array['chair', 'vice_chair', 'backroom', 'frontroom', 'crisis_director'])));
create policy "staff write feed" on feed_entries for insert
  with check (actor_id = auth.uid() and has_committee_role(committee_id));

-- Linked actions in one commit --------------------------------------------

-- Passing a motion records the result, opens its activity and queue together.
-- Idempotent: a double-click or retry returns the existing activity.
create or replace function pass_motion(p_motion_id uuid, p_title text)
returns uuid language plpgsql security invoker as $$
declare
  m motions;
  existing uuid;
  new_id uuid;
begin
  select * into m from motions where id = p_motion_id for update;
  if not found then raise exception 'motion not found'; end if;

  select id into existing from activities where motion_id = p_motion_id;
  if existing is not null then return existing; end if;

  update motions set status = 'passed' where id = p_motion_id;
  update motions set status = 'not_voted'
    where session_id = m.session_id and status in ('proposed', 'voting') and id <> p_motion_id;

  insert into activities (committee_id, motion_id, kind, title, slot_count, speaker_time_sec)
  values (
    m.committee_id, m.id,
    case m.type when 'moderated' then 'moderated' when 'unmoderated' then 'unmoderated' else 'other' end,
    p_title,
    case when m.type = 'moderated' and m.speaker_time_sec > 0 then m.duration_sec / m.speaker_time_sec end,
    m.speaker_time_sec
  )
  returning id into new_id;

  return new_id;
end $$;

-- Live updates
alter publication supabase_realtime add table
  motions, vote_tallies, activities, queue_entries, clock_states, scores,
  crisis_items, timeline_events, feed_entries, attendance;

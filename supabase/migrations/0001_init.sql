-- chair.io schema. Access is enforced here with row-level security and checked
-- functions, never only in the client.
--
-- Committee state is stored as one row per item (a roster position, a motion, a crisis
-- note, a score, ...) in committee_items, so two people editing different items never
-- overwrite each other. All writes go through apply_changes(), which checks the caller's
-- role and saves a batch of linked changes in one transaction.

create extension if not exists pgcrypto;

-- Conferences and membership ------------------------------------------------

create table conferences (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_by uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now()
);

-- Leadership (Secretary-General and designated staff) sees and manages a whole conference.
create table conference_leaders (
  conference_id uuid not null references conferences on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (conference_id, user_id)
);

create table committees (
  id uuid primary key default gen_random_uuid(),
  conference_id uuid not null references conferences on delete cascade,
  name text not null check (length(trim(name)) > 0),
  type text not null check (type in ('general_assembly', 'specialized', 'crisis')),
  created_at timestamptz not null default now()
);

-- A person can hold several roles in a committee.
create table committee_staff (
  committee_id uuid not null references committees on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in (
    'chair', 'vice_chair', 'tech', 'backroom', 'frontroom', 'crisis_director', 'helper'
  )),
  -- Copied from the invitation, so staff lists can show who is who.
  email text not null default '',
  primary key (committee_id, user_id, role)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  committee_id uuid not null references committees on delete cascade,
  email text not null check (position('@' in email) > 1),
  role text not null check (role in (
    'chair', 'vice_chair', 'tech', 'backroom', 'frontroom', 'crisis_director', 'helper'
  )),
  invited_by uuid not null default auth.uid() references auth.users,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (committee_id, email, role)
);

-- Committee state -----------------------------------------------------------

create table committee_items (
  committee_id uuid not null references committees on delete cascade,
  collection text not null,
  item_id text not null,
  data jsonb not null,
  deleted boolean not null default false,
  version int not null default 1,
  updated_by uuid not null references auth.users,
  updated_by_name text not null default '',
  updated_at timestamptz not null default now(),
  primary key (committee_id, collection, item_id)
);

-- Who changed what, and when. Every write to committee_items lands here.
create table change_log (
  id bigint generated always as identity primary key,
  committee_id uuid not null,
  collection text not null,
  item_id text not null,
  before jsonb,
  after jsonb,
  actor uuid,
  at timestamptz not null default now()
);

create index change_log_committee on change_log (committee_id, at desc);

create or replace function log_item_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into change_log (committee_id, collection, item_id, before, after, actor)
  values (
    new.committee_id, new.collection, new.item_id,
    case when tg_op = 'UPDATE' then old.data end,
    case when new.deleted then null else new.data end,
    auth.uid()
  );
  return new;
end $$;

create trigger committee_items_log
  after insert or update on committee_items
  for each row execute function log_item_change();

-- Access helpers ------------------------------------------------------------

create or replace function is_conference_leader(conf uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from conference_leaders where conference_id = conf and user_id = auth.uid());
$$;

-- True if the caller holds any of `roles` in the committee (any role when null),
-- or leads its conference.
create or replace function has_committee_role(cid uuid, roles text[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from committee_staff s
    where s.committee_id = cid and s.user_id = auth.uid()
      and (roles is null or s.role = any (roles))
  ) or exists (
    select 1 from committees c
    where c.id = cid and is_conference_leader(c.conference_id)
  );
$$;

create or replace function committee_type(cid uuid)
returns text language sql stable security definer set search_path = public as $$
  select type from committees where id = cid;
$$;

-- Roles that may see crisis notes and other backroom-only material.
create or replace function crisis_roles() returns text[] language sql immutable as $$
  select array['chair', 'vice_chair', 'backroom', 'frontroom', 'crisis_director'];
$$;

create or replace function chair_roles() returns text[] language sql immutable as $$
  select array['chair', 'vice_chair'];
$$;

-- Who may read an item. Mirrors the app: scores, private notes and awards are chairs-only;
-- crisis pipeline items and restricted feed entries are backroom-only; helpers see their own
-- observations.
create or replace function can_read_item(cid uuid, coll text, item jsonb, author uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when coll in ('scores', 'delegateNotes', 'awards', 'conflicts') then has_committee_role(cid, chair_roles())
    when coll = 'observations' then has_committee_role(cid, chair_roles()) or author = auth.uid()
    when coll = 'pipeline' and committee_type(cid) = 'crisis' then has_committee_role(cid, crisis_roles())
    when coll = 'feed' and coalesce((item ->> 'restricted')::boolean, false) then has_committee_role(cid, crisis_roles())
    else has_committee_role(cid)
  end;
$$;

-- Who may write an item. Helpers may only send observations and feed entries.
create or replace function can_write_item(cid uuid, coll text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when coll in ('scores', 'delegateNotes', 'awards') then has_committee_role(cid, chair_roles())
    when coll = 'observations' then has_committee_role(cid, array['chair', 'vice_chair', 'helper'])
    when coll = 'feed' then has_committee_role(cid)
    when coll = 'pipeline' and committee_type(cid) = 'crisis' then has_committee_role(cid, crisis_roles())
    else has_committee_role(cid, array['chair', 'vice_chair', 'tech', 'backroom', 'frontroom', 'crisis_director'])
  end;
$$;

-- Row-level security --------------------------------------------------------

alter table conferences enable row level security;
alter table conference_leaders enable row level security;
alter table committees enable row level security;
alter table committee_staff enable row level security;
alter table invitations enable row level security;
alter table committee_items enable row level security;
alter table change_log enable row level security;

create policy "members read conference" on conferences for select
  using (is_conference_leader(id)
    or exists (select 1 from committees c where c.conference_id = conferences.id and has_committee_role(c.id)));

create policy "leaders read leaders" on conference_leaders for select
  using (user_id = auth.uid() or is_conference_leader(conference_id));

create policy "staff read committee" on committees for select using (has_committee_role(id));

create policy "staff read staff list" on committee_staff for select
  using (user_id = auth.uid() or has_committee_role(committee_id));

create policy "leaders and chairs read invitations" on invitations for select
  using (has_committee_role(committee_id, chair_roles())
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

create policy "read permitted items" on committee_items for select
  using (can_read_item(committee_id, collection, data, updated_by));

create policy "leaders read change log" on change_log for select
  using (exists (select 1 from committees c where c.id = committee_id and is_conference_leader(c.conference_id)));

-- Writes go through the functions below; there are no direct insert/update policies.

-- Conference and committee management ---------------------------------------

create or replace function create_conference(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  insert into conferences (name, created_by) values (trim(p_name), auth.uid()) returning id into cid;
  insert into conference_leaders (conference_id, user_id) values (cid, auth.uid());
  return cid;
end $$;

create or replace function create_committee(p_conference uuid, p_name text, p_type text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not is_conference_leader(p_conference) then raise exception 'only conference leadership can add committees'; end if;
  insert into committees (conference_id, name, type) values (p_conference, trim(p_name), p_type) returning id into cid;
  return cid;
end $$;

-- Leadership and chairs invite staff by email. The invite is accepted when that person signs in.
create or replace function invite_staff(p_committee uuid, p_email text, p_role text)
returns uuid language plpgsql security definer set search_path = public as $$
declare iid uuid;
begin
  if not has_committee_role(p_committee, chair_roles()) then raise exception 'only chairs or leadership can invite staff'; end if;
  insert into invitations (committee_id, email, role, invited_by)
  values (p_committee, lower(trim(p_email)), p_role, auth.uid())
  on conflict (committee_id, email, role) do update set accepted_at = invitations.accepted_at
  returning id into iid;
  return iid;
end $$;

create or replace function accept_invitations()
returns int language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n int;
begin
  if auth.uid() is null or me = '' then return 0; end if;
  insert into committee_staff (committee_id, user_id, role, email)
    select committee_id, auth.uid(), role, me from invitations where lower(email) = me and accepted_at is null
    on conflict do nothing;
  update invitations set accepted_at = now() where lower(email) = me and accepted_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function remove_staff(p_committee uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_committee_role(p_committee, chair_roles()) then raise exception 'only chairs or leadership can remove staff'; end if;
  delete from committee_staff where committee_id = p_committee and user_id = p_user and role = p_role;
end $$;

-- Saving committee state ------------------------------------------------------

-- Applies a batch of item changes in one transaction:
--   [{ "collection": "...", "item_id": "...", "data": {...}, "deleted": false, "base_version": 3 }]
-- base_version is optional. When given and the stored version has moved on, the change is
-- not applied; both values are kept in the "conflicts" collection for chairs to resolve.
-- Returns { "applied": n, "conflicts": [...] }.
create or replace function apply_changes(p_committee uuid, p_changes jsonb, p_name text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ch jsonb;
  coll text;
  iid text;
  existing committee_items;
  conflict_id text;
  applied int := 0;
  conflicts jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if jsonb_typeof(p_changes) <> 'array' then raise exception 'changes must be an array'; end if;

  for ch in select * from jsonb_array_elements(p_changes) loop
    coll := ch ->> 'collection';
    iid := ch ->> 'item_id';
    if coll is null or iid is null then raise exception 'each change needs collection and item_id'; end if;
    if not can_write_item(p_committee, coll) then
      raise exception 'not allowed to change % in this committee', coll using errcode = '42501';
    end if;

    select * into existing from committee_items
      where committee_id = p_committee and collection = coll and item_id = iid
      for update;

    if found and ch ? 'base_version' and (ch ->> 'base_version')::int <> existing.version then
      conflict_id := coll || '/' || iid || '/' || gen_random_uuid();
      insert into committee_items (committee_id, collection, item_id, data, updated_by, updated_by_name)
      values (
        p_committee, 'conflicts', conflict_id,
        jsonb_build_object(
          'id', conflict_id, 'collection', coll, 'item_id', iid,
          'kept', existing.data, 'kept_by', existing.updated_by_name,
          'other', ch -> 'data', 'other_by', p_name, 'at', (extract(epoch from now()) * 1000)::bigint
        ),
        auth.uid(), p_name
      );
      conflicts := conflicts || jsonb_build_object('collection', coll, 'item_id', iid);
      continue;
    end if;

    insert into committee_items (committee_id, collection, item_id, data, deleted, updated_by, updated_by_name)
    values (p_committee, coll, iid, coalesce(ch -> 'data', 'null'::jsonb), coalesce((ch ->> 'deleted')::boolean, false), auth.uid(), p_name)
    on conflict (committee_id, collection, item_id) do update
      set data = excluded.data,
          deleted = excluded.deleted,
          version = committee_items.version + 1,
          updated_by = excluded.updated_by,
          updated_by_name = excluded.updated_by_name,
          updated_at = now();
    applied := applied + 1;
  end loop;

  return jsonb_build_object('applied', applied, 'conflicts', conflicts);
end $$;

-- Functions are executable by everyone by default; only signed-in users may call these.
revoke execute on function create_conference(text) from public, anon;
revoke execute on function create_committee(uuid, text, text) from public, anon;
revoke execute on function invite_staff(uuid, text, text) from public, anon;
revoke execute on function accept_invitations() from public, anon;
revoke execute on function remove_staff(uuid, uuid, text) from public, anon;
revoke execute on function apply_changes(uuid, jsonb, text) from public, anon;
revoke execute on function log_item_change() from public, anon;

grant execute on function create_conference(text) to authenticated;
grant execute on function create_committee(uuid, text, text) to authenticated;
grant execute on function invite_staff(uuid, text, text) to authenticated;
grant execute on function accept_invitations() to authenticated;
grant execute on function remove_staff(uuid, uuid, text) to authenticated;
grant execute on function apply_changes(uuid, jsonb, text) to authenticated;

-- Live updates: staff receive changes to items they are allowed to read.
alter publication supabase_realtime add table committee_items;

# chair.io

Shared committee workspace for Model UN staff: chairs, tech operators and backroom.
Each staff member gets a personal view of one shared committee record.

Stack: React, TypeScript, Vite, Tailwind, Supabase (PostgreSQL).

## Run

```bash
npm install
cp .env.example .env.local   # optional: add Supabase keys
npm run dev
```

The app runs local-only without Supabase keys.

## Layout

```
src/
  lib/        domain types, vote math, caucus slots, offline clock, outbox, Supabase client
  hooks/      useClock (tech controls ↔ projector window)
  routes/     ConferenceHome, ChairDashboard, TechWorkspace, Backroom, ProjectorPage
  components/ CommitteeLayout with save indicator
supabase/
  migrations/ schema, row-level security, pass_motion()
```

## Routes

| Path | Who |
| --- | --- |
| `/` | Conference home |
| `/c/:id/chair` | Chairs and vice chairs |
| `/c/:id/tech` | Tech operator |
| `/c/:id/backroom` | Backroom and crisis staff |
| `/projector/:id` | Room-facing timer (second window on HDMI display) |

## Database

Apply `supabase/migrations/0001_init.sql` with the Supabase CLI (`supabase db push`)
or paste it into the SQL editor. Enable the Google provider under Authentication.

## Milestones

1. Projector and timer prototype
2. Conference foundation (auth, roles, roster, attendance)
3. Debate workflow (motions, tallies, queues)
4. Chair workspace (scoring, helpers, conflicts)
5. Crisis and recovery (backroom, timeline, backups)
6. Full mock and scale test

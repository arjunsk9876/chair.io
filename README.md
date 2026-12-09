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

The app runs local-only without Supabase keys. Committee state (members, attendance,
speakers lists, caucus queue) is shared between windows on the same device until the
database sync lands in milestone 2.

## Test

```bash
npm test          # unit tests
npm run test:e2e  # browser tests (uses installed Google Chrome locally)
```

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

| Path | Who | What |
| --- | --- | --- |
| `/` | Organizers | Create committees; see what is waiting on each role |
| `/c/:id/chair` | Chairs | Feedback grid with notes, POIs and private notes; helper observations; roster and attendance; crisis notes or papers; awards |
| `/c/:id/tech` | Tech operator | Timer, motions and votes, moderated caucus, speakers list, tally, Doc/Slides/resolution links, display check |
| `/c/:id/backroom` | Backroom | Crisis notes or GA papers through each stage with decisions and history; crisis timeline or agenda |
| `/c/:id/helper` | Helpers | Phone form to send observations to the chairs |
| `/projector/:id` | The room | Speaker name and timer only |

Every workspace has an Activity feed: notices for other staff's actions, announcements that stay until
dismissed, and an unread count in the tab title. Crisis note entries are visible only to chairs and backroom.
Panels collapse, and tech can arrange its panels; the layout is saved on the device.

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

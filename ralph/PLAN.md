# Portals polish: speed, sign-in, and what belongs where (D-057 follow-up)

Branch: `feat/portals-polish`

*Approved by Nathan 2026-12-07 for tonight's loop. Source of truth for this
run; the task list is `ralph/TASKS.md`, the running log `ralph/PROGRESS.md`.
The previous run (the overhaul itself) is in
`ralph/archive/2026-12-06-portals-overhaul/`.*

## Why
Nathan used the new admin and superuser portals on production (2026-12-07)
and reported, in his words:

1. "I still see the feedback in Canvas, so let's get that out of there."
2. "In the admin portal, I cannot switch back to all departments after
   clicking into a specific department."
3. "Sometimes when I sign in, it takes me to the DALAA course view and not
   the admin portal. I don't want to see the course view from the website.
   That should only be in Canvas."
4. "I always have to sign out and then click Team Sign In."
5. "When I click Sign In, it should change colors or make it more apparent
   that I clicked Sign In."
6. "When I click Super User Portal, nothing happens. I'm still confused about
   the interaction between Super User Portal and Admin Portal."
7. "It seems like the page crashes after I sit idle for a few seconds." (A
   black "This page couldn't load · A server error occurred" screen.)

## What we already know (Claude, 2026-12-07, from production logs and code)

- **Items 2, 6 and 7 are mostly one bug: slow pages.** Production logs show
  `GET /superuser` and `GET /admin/all` failing with "The database didn't
  answer within 25 s", `canceling statement due to statement timeout`
  (57014) and `CONNECTION_DESTROYED` on the Supabase pooler. A click on
  "Superuser portal" or "All departments" waits 25 s and then errors, so it
  looks like nothing happened. Suspects:
  - `listTeachers` (`src/admin/accounts.ts`): several correlated subqueries
    over `ai_calls` per user.
  - The superuser Overview (`src/app/(superuser)/superuser/page.tsx`) runs
    about 9 queries in one `Promise.all`, and the pool has 5 connections.
  - `latencyByModel` (`src/ai/logs.ts`, `percentile_cont`).
  - The department list and budget sums (`src/departments/budget.ts`,
    `departmentBudgets` / `courseBudgets`).
- **The crash takes down the server.** A timed-out query also left an
  `Unhandled Rejection` that ended the Node process ("exited with exit
  status: 128"). The 25 s timeout wrapper in the database client (search
  `didn't answer within`) must never leave the original query's rejection
  unhandled.
- **Item 3 and 4 come from sessions having no origin.** `/sign-in` redirects
  anyone already signed in to `/` (`src/app/sign-in/page.tsx:30`), and `/`
  sends staff to `/courses` (`src/app/page.tsx:45`). A session started
  from Canvas (LTI launch, or the new-tab fallback through `/api/lti/open`)
  is the same cookie as a website sign-in (`src/auth/session.ts`,
  `startSession` in `src/auth/current.ts`). So someone who opened DALAA
  from Canvas, then visits the website, lands in the course view and can't
  reach the sign-in form without signing out.
- **Item 1:** the course Help tab
  (`src/app/(teacher)/courses/[courseId]/help/page.tsx`) shows super users
  "Everyone's feedback", every report anyone sent, inside Canvas.
- **Item 6, the confusion:** both portals have one plain text link to the
  other ("Superuser portal" / "Admin portal", `PortalSwitch` in
  `src/components/portal-shell.tsx`). Nothing says what each portal is for
  or which one you're in, beyond the small title.

## Decisions for this run

- **Course pages are Canvas-only.** A session records where it started:
  `canvas` (an LTI launch, or `/api/lti/open` for a course page) or
  `website` (a sign-in on `/sign-in`, or `/api/lti/open` for an admin portal
  path). With a website session, every teacher and student page
  (`(teacher)`, `/courses*`, `/activities*`, `/settings*` and the like)
  redirects to the person's portal home. It never shows course views.
  Cookies made before this change still verify and count as `canvas`, so
  nobody is signed out.
- **Where people land.** `/sign-in` with no session, or with a Canvas session,
  shows the sign-in form; signing in replaces the session. `/sign-in` with a
  website session goes to the portal home. `/` signed in on the website goes
  to the portal home. Portal home is `/superuser` for super users and
  `/admin` for department admins. A website session of someone who is
  neither (a plain teacher) is refused at sign-in, as today. Sign out lands
  on `/sign-in`.
- **Super users land on the Superuser portal.** Its Overview gets a short
  "Departments" panel (spend and budget per department, linking to
  `/admin/d/<id>`), and the two portals get a clear switch (T07).
- **Feedback stays fileable in Canvas; the inbox doesn't.** Teachers keep the
  yellow Feedback tab, "Give feedback", and their own "Your feedback" list
  on Help, because pilot teachers need to report and see what became of
  their reports. Super users no longer see "Everyone's feedback" in Canvas.
  On Help they see only their own reports, like any teacher, plus a link
  "Open the feedback inbox ↗" (new tab to `/superuser/feedback`).
- **The Feedback tab is everywhere while we develop (Nathan, 2026-12-07).**
  The yellow Feedback tab (`FeedbackButton`, `src/components/feedback`) is on
  every page of both portals, including their loading, error and not-found
  pages, and on `/sign-in`, as it is in Canvas. Reports filed from the
  portals land in the same inbox, with the portal page as their place.
  Anyone signed out can't file one (as today); on `/sign-in` it may ask
  them to sign in first, or not show. Decide from how `FeedbackButton`
  handles no session, and say which in PROGRESS.
- **Every click shows it was heard.** Sign-in buttons and every portal form
  button show a pending state (disabled, a different color, "Signing in…" /
  "Saving…"), using `useFormStatus` or the existing `Button` component.
  Portal routes get a `loading.tsx`, so moving between pages shows a
  skeleton at once instead of a frozen screen.
- **Speed target:** every portal page answers in under 2 s on production's
  data, with no query over 500 ms.

## Ground rules (same as every run)
- **DALAA is an LTI tool inside Canvas only (D-047).** Teachers and students
  never sign in on the website; only super users and department admins use
  `/sign-in`.
- Follow `CLAUDE.md`: plain language, one place per concept, RLS on any new
  table, new migrations only (additive: indexes and nullable columns), never
  edit an applied one.
- **Security:** every page, route and server action in the portals still calls
  its guard from `src/auth/guards.ts` first (`src/auth/guards.test.ts` must
  stay green). The session origin is signed with the session; it is never a
  separate, forgeable cookie. Website sessions never widen what someone can
  do; they only change which pages are shown.
- **Production data is read-only for the loop.** To find slow queries you may
  run `EXPLAIN (ANALYZE, BUFFERS)` on **SELECT statements only**, against
  production, inside `begin transaction read only; … rollback;`, through a
  small script that gets the URL the way `scripts/migrate-prod.sh` does and
  never prints it. No writes, no `ANALYZE` of tables, no settings changes.
  Write down every query you ran in PROGRESS.
- A change a teacher would notice gets a plain line in
  `src/help/release-notes.ts` under that day's date.
- AI calls in tests are mocked. Commits use plain messages, explicit paths,
  **no Co-Authored-By trailer and no "Generated with Claude" line.**

## Merge safety
- Checkpoints follow `ralph/PROMPT.md` (additive migrations only, applied
  with `scripts/migrate-prod.sh` first, auto-merge on green `ci-ok`,
  Nathan's standing authorization).
- **Extra step after every checkpoint deploy (2026-12-07: production was
  pinned to a Dec 4 build for three days without anyone noticing).** Once
  the deployment is READY, wait one minute and run
  `vercel -Q ~/.vercel-dalaa inspect dalaa-v1.vercel.app`. Its `url` must be
  the new deployment's. If it isn't, **don't promote**: mark the checkpoint
  `BLOCKED: needs Nathan — production domain not on the new build`, and
  stop.

## Testing in the browser
`npm run dev` (Node 22: `source ~/.nvm/nvm.sh && nvm use 22`), sign in on
`/sign-in` with "Test sign-in with a login ID" (`DEV_SIGN_IN=1`) as `natetest`
(super user). For a department admin, make a sample admin temporary
(PROGRESS of the last run shows how) and remove it afterwards. To reproduce a
Canvas session locally, start one the way `/api/lti/open` does (a login code
from `src/lti/handoff.ts`), or use the dev sign-in and set the origin with a
test helper. Check 1280px and 390px with `playwright-cli`. The local
database is `postgresql://postgres@127.0.0.1:54329/postgres?sslmode=disable`.
Leave local data as you found it. Never write to production.

## Out of scope tonight
New features (hints, attempts, per-criterion feedback, reading beside the
chat), the audit's ops items (backups, Supabase plan, database role, key
rotation), the second sign-in step, and the 429 retry.

# Tasks

One task per pass, top to bottom. Mark `[x]` when the **Done when** check
passes. If a task is too big for one pass, split it here into `a`/`b`
sub-tasks and do the first one. Record failed attempts as `(attempts: N)` on
the task line. After 3, mark it `BLOCKED: <reason>` and move on.
`BLOCKED: needs Nathan` is for things only he can do.

Statuses: `[ ]` todo · `[x]` done · `[!]` blocked

Every task: read `ralph/PLAN.md` first (it's the design, including Nathan's
seven reported problems), add tests with the code, check the UI in a real
browser at 1280px and 390px, add a release-notes line when a teacher would
notice. **Security rule for every task:** every portal page, route and
server action keeps calling its guard from `src/auth/guards.ts` first, and
hiding a link is never the protection.

## A. Stop the crashes and the waits

- [x] **T01 A slow query never crashes the server.** Find the database
  client's 25 s timeout (search `didn't answer within`) and make sure that
  when it fires, the original query's promise is still handled: no
  `Unhandled Rejection` and no process exit. Look for the same pattern
  anywhere else promises race a timer. Add `error.tsx` for `(admin)` and
  `(superuser)` in DALAA's own style ("This page took too long to load" /
  "Something went wrong", a Try again button calling `reset()`, the error's
  digest in small text), so the black Next.js screen never shows in the
  portals. **Done when:** a test where a query outlives the timeout produces
  the timeout error and no unhandled rejection (use vitest's
  `unhandledRejection` detection or a process listener in the test); the
  error page renders in the browser (throw from a dev-only test page or a
  temporary change, then remove it) at both widths.

- [x] **T02a Measure, and cut the Overview's queries.** (Split from T02.)
  `npm run profile-portals [-- --prod]` times every query of `/superuser`,
  `/admin/all` and `/admin/d/[id]` read-only; `listTeachers` and
  `spendSummary` rewritten as grouped passes; the Overview runs in two
  batches of at most five. Times in PROGRESS.

- [x] **T02b The rest of the portal pages, measured.** (Production run not done: see T02b-prod.) Extend
  `scripts/profile-portals.mts` to `/superuser/logs`, `/superuser/people`,
  `/superuser/feedback` and each `/admin/d/[id]/…` sidebar page; record each
  page's slowest query on production in PROGRESS; sequence any page that
  fires more than five queries at once (the admin layout's switcher plus the
  department layout plus the page). Indexes only where a plan shows a
  sequential scan that matters.

- [!] **T02b-prod Production times for the T02b pages.** BLOCKED: needs
  Nathan. The loop's permission check refused `npm run profile-portals --
  --prod` (2026-12-08). Run it once (read-only, rolled back, URL never
  printed) and paste each page's slowest query into PROGRESS, or allow it
  for the loop.

- [x] **T02c Skeletons on navigation.** `loading.tsx` for `(admin)/admin`,
  `(admin)/admin/d/[departmentId]` and `(superuser)/superuser`, inside the
  shell (with the Feedback tab, T08b); browser shows it on navigation at both
  widths.

- **T02 (original, kept for reference; done as T02a–c, not a task) The portal pages are fast.** Measure first. For `/superuser`,
  `/admin/all`, `/admin/d/[id]` (each sidebar page), `/superuser/logs` and
  `/superuser/people`, list every query the page runs. Time each against
  production with `EXPLAIN (ANALYZE, BUFFERS)`, SELECT only, in a read-only
  transaction (PLAN.md, "Production data is read-only"). Write the slowest
  ones and their times in PROGRESS. Then fix them:
  - rewrite correlated per-row subqueries as one grouped pass (for example
    `listTeachers`: one `group by payer_id` over `ai_calls` joined in, not
    four subqueries per user)
  - add indexes only where a plan shows a sequential scan that matters, as
    an additive migration
  - drop queries a page doesn't use (the superuser Overview still lists all
    teachers only to count paused ones and failed keys; count those in SQL)
  - never fire more queries at once than the pool can serve (5 in
    production): sequence or combine them
  
  Add `loading.tsx` to `(admin)/admin`, `(admin)/admin/d/[departmentId]`
  and `(superuser)/superuser`: a skeleton inside the shell, so a click on
  "Superuser portal", the department switcher or the sidebar shows something
  at once. **Done when:** PROGRESS has before/after times for each page's
  slowest query, all under 500 ms on production; tests still green (PGlite
  tests for any rewritten query, same results as before on the same
  fixtures); the browser shows the skeleton on navigation; lint and
  typecheck green.

- [x] **T03 CHECKPOINT A.** Checkpoint procedure (`ralph/PROMPT.md`) plus
  PLAN.md's extra step (production domain must be on the new build). PR
  title: "Portals: no more crashes, fast pages". After the deploy, open
  `https://dalaa-v1.vercel.app/superuser` and `/admin/all` with `curl -w
  '%{time_total}'` while signed out (they redirect fast), and read
  `vercel -Q ~/.vercel-dalaa logs --project dalaa-v1 --since 15m --level
  error` for new errors. Stay on the branch and `git pull origin main`.

## B. Sign-in and where people land

- [x] **T04 Sessions know where they started.** Add the origin (`canvas` or
  `website`) inside the signed session (`src/auth/session.ts`,
  `startSession` in `src/auth/current.ts`). Old cookies without it verify
  as `canvas`, so nobody is signed out. LTI launch → `canvas`. `/api/lti/open`
  → `canvas` for course paths, `website` for `/admin…` paths. `/sign-in`
  (password and the dev login ID) → `website`. Expose it on the actor (e.g.
  `actor.origin`). **Done when:** tests: each way in produces the right
  origin; an old cookie verifies as `canvas`; a cookie with its origin
  changed by hand fails verification; lint, typecheck, tests green.

- [x] **T05 Course views are Canvas-only; the website lands in the portal.**
  With a `website` session, every teacher and student page redirects to the
  portal home: `/superuser` for super users, `/admin` for department admins
  (one helper, e.g. `portalHome(actor)`, used everywhere). Enforce it in one
  place: the teacher and student layouts, or the proxy/middleware if the
  repo has one. `/` signed in on the website → portal home. `/sign-in`:
  - no session → the form
  - a `canvas` session → the form, with one line "You're signed in from
    Canvas. Sign in here to open the admin or superuser portal."
  - a `website` session → portal home

  Signing in always replaces the session and goes to portal home. Sign out →
  `/sign-in`. The portal top bars lose "Your courses" (course views aren't
  on the website any more). **Done when:** tests for the redirects (a
  website session on a course page, `/`, and `/sign-in`; a canvas session on
  `/sign-in` sees the form); browser: sign in as natetest → `/superuser`;
  visit `/courses` → back to `/superuser`; with a canvas session,
  `/sign-in` shows the form and signing in lands in the portal without
  signing out first; both widths.

- [x] **T06 Every click shows it was heard.** The sign-in buttons (password
  and dev login ID) show a pending state: disabled, a different color, and
  "Signing in…". Use the shared `Button` (`src/components/ui.tsx`) if it can
  take a pending state from `useFormStatus`; otherwise add that once there,
  and use it for every form button in both portals (Save, Add, Remove,
  Pause…). Check the department switcher: from any `/admin/d/<id>/…` page, a
  super user can go back to "All departments" in one click, at both widths.
  Nathan reported he couldn't. If it's only the slow page (T02), say so;
  otherwise fix it, and close the menu on navigation. **Done when:** a test
  for the pending button (React Testing Library, if the repo has it; else a
  browser check described in PROGRESS); browser: the sign-in button visibly
  changes on click; switcher round trip department → All departments →
  another department works at both widths.

## C. What belongs where

- [x] **T07 Two portals, plainly.** Replace the text links between portals
  with a clear two-part switch in the top bar for super users: `Admin portal
  | Superuser portal`, with the current one highlighted (`aria-current`).
  Department admins see neither (they only have the admin portal). Each
  portal's home gets one sentence under its title saying what it's for:
  - Admin: "AI budgets, models and usage for each department. You're seeing
    this as a super user: every department."
  - Superuser: "The DALAA team's tools: feedback, people, departments, the
    model list and logs."

  The superuser Overview gains a "Departments" panel: each department's spend
  this period and budget bar (reuse `BudgetBar` from `src/components`),
  linking to `/admin/d/<id>`, and "See all in the admin portal". Keep it to
  one query (T02's speed target). **Done when:** browser at both widths as a
  super user (switch both ways, current one highlighted) and as a department
  admin (no switch); tests for the panel's query; release note not needed
  (admins only).

- [x] **T08 Feedback inbox out of Canvas.** (Browser check moved to T09: the loop's permission check refused making a local login code.) On the course Help tab
  (`src/app/(teacher)/courses/[courseId]/help/page.tsx`), super users no
  longer see "Everyone's feedback" or the Mine/Everyone toggle: everyone sees
  "Your feedback" (their own reports), as teachers do. Super users get one
  extra line: "Open the feedback inbox ↗" (new tab, `/superuser/feedback`).
  Remove `listEveryonesReports` if nothing else uses it. Check the rest of
  the teacher side for other places that show other people's feedback
  (Settings, notices, the course page) and remove them the same way.
  Teachers keep the yellow Feedback tab, "Give feedback" and "Your
  feedback". **Done when:** a test that the Help page's report list for a
  super user is their own only; browser check of Help in an iframe and
  directly as natetest at both widths.

- [ ] **T08b The Feedback tab on every portal page.** (Nathan, 2026-12-07:
  "the feedback tab should be present in both admin and superuser portal
  too. it needs to be everywhere while we develop.") `PortalShell` already
  renders `FeedbackButton`; make sure it shows, and works, on every page of
  `/admin` and `/superuser`, including `loading.tsx`, `error.tsx` and
  not-found pages (T01/T02 added some of these; an `error.tsx` may sit
  outside the shell, so add the button there directly), and on `/sign-in`
  if a report can be filed there (PLAN.md). A report filed from a portal page
  records that page, shows in `/superuser/feedback` with a sensible place
  (`src/feedback/area.ts` may need an "Admin portal" / "Superuser portal"
  area), and its screenshot works outside the Canvas frame. **Done when:**
  a test for the area of portal URLs; browser: file one report from
  `/admin/d/<id>/budget` and one from `/superuser/logs` locally at both
  widths, see both in the local inbox, then delete those two local test
  reports.

- [ ] **T09 Walk through Nathan's seven problems.** As natetest (super user)
  and as a temporary sample department admin, locally at 1280 and 390,
  repeat each problem from PLAN.md's list and write in PROGRESS, one line
  each, whether it's fixed and how you checked. Fix any small leftover in
  this pass; split out anything bigger as T09a, T09b…. **Also T08's browser
  check:** Help as natetest in a Canvas session (iframe and direct) at both
  widths shows only "Your feedback" and "Open the feedback inbox" (new tab). Remove the temporary
  admin afterwards. **Done when:** all seven lines in PROGRESS say fixed, or
  name the follow-up task.

- [ ] **T10 CHECKPOINT B (final).** Checkpoint procedure plus PLAN.md's
  extra step. PR title: "Portals: sign-in lands in the portal, course views
  stay in Canvas, clearer switch, feedback inbox out of Canvas". Body: what
  changed for super users, department admins and teachers, and Nathan's
  seven problems with their status. After the deploy, read production's
  error log for the last 15 minutes. Then write `DONE` to `ralph/STATUS`.

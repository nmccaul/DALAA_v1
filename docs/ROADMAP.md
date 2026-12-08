# Roadmap

*Updated 2026-12-07 (D-057: the admin and superuser portals); D-047: DALAA
is an LTI 1.3 tool inside Canvas only.
Mirrors the GitHub project board. Nothing under "Later" is committed: it gets
built when the pilot shows a need.*

## Done

- **The chassis:** Next.js + Postgres, plain SQL migrations, CI, one scope
  builder for every ownership check, the Canvas-style UI shell (D-032).
- **LTI 1.3 in a real Canvas** (`gitgrade.opencanvaslms.org`, D-020):
  - launch and sign-in
  - class list (NRPS)
  - adding an activity from Canvas (Deep Linking) or from DALAA (Assign,
    D-034)
  - sending grades (AGS) with reconciliation
  - the new-tab fallback when the frame drops cookies
- **Study Chat**, the first tool (D-021):
  - a six-step wizard that drafts from the teacher's materials (D-034, D-037)
  - eleven modes in seven kinds
  - the student's read-then-chat screen (D-036, D-040), with dictation (D-038)
  - AI grading against a rubric, teacher changes with reasons, disputes
    (D-045)
  - a practice run with a simulated student
- **Results:** one Gradebook with Canvas status and disputes (D-046), and
  Insights per assignment, as a dashboard (D-035).
- **Materials:** paste, upload (PDFs shown as pages), web pages, Canvas pages
  and files (OAuth), teacher-only notes (D-043).
- **Feedback** from any page, with a screenshot, and an inbox (D-042).
- **Two portals outside Canvas** (D-057): the admin portal (`/admin`), where
  department admins set budgets and models and see usage, and the superuser
  portal (`/superuser`), where the DALAA team handles feedback, people,
  departments, the model list and logs. Every course is in a department.

## Now — the pilot on gitgrade

A pilot teacher uses it in the test Canvas and files feedback. Fixes ship in
small PRs and overnight batches (`ralph/`).

- [ ] **Rename DALAA → dala inside the app** (D-060): page titles, headings, help, emails and the teacher sidebar's mark. The public site already says dala.

### Data safety follow-ups (database audit 2026-12-07, D-058)

Done: no test sign-in on the live site (#240), deleted activities restorable
(#241), grade history (#242), index and function fixes (#243), previews on a
separate staging database with their own secrets, production's session and
View-as secrets rotated (#244), a nightly encrypted, restore-checked backup
(#245, #246).

Still to do, most important first:

1. [x] **Nightly backup on** (2026-12-08, #246): encrypted to
   `.github/backup-public-key.asc`, restore-checked every run (46 of 46
   tables), kept 30 days in the private Blob store. The private key is in
   Nathan's Keychain ("DALAA backup private key"): **copy it into a
   password manager**, or the backups can't be read if this Mac is lost.
2. [ ] **Real backups: Supabase Pro for `dalaa-db`** (from $25/month, billed
   through Vercel) for daily backups, and point-in-time recovery before
   the Winter pilot. Then do one restore drill and keep the nightly copy
   or drop it.
3. [ ] **Retention rule for student records** (chats, attempts, results, AI
   ledger, feedback): decide with Lucy and Dr. Sampson, write it in
   DECISIONS; BYU's review will ask (also "Next — BYU" item 3).
4. [ ] **Feedback screenshots out of the database** (37 MB of ~40 MB;
   `feedback_reports.screenshot` may show student data) into private
   storage, with closed reports' screenshots deleted after a while.
5. [ ] **The app's own database role** (`dalaa_app`: rows only, no schema
   changes) instead of the owner; migrations keep the owner. Do it with
   someone watching the switch.
6. [ ] **Supabase dashboard toggles:** leaked-password protection on;
   pooler size 5 → about 15; Data API off (DALAA doesn't use it).
7. [ ] **Remove the sample departments from production** (Departments →
   "Remove the sample departments"); staging keeps its own copy.
8. [ ] **Production's Canvas keys:** `LTI_PRIVATE_KEY`,
   `CANVAS_OAUTH_CLIENT_SECRET` and `CANVAS_TOKEN_KEY` were readable by
   preview builds until #244. Decide whether to rotate them (the LTI key
   via the JWKS endpoint; the OAuth secret in Canvas's developer key; the
   token key means re-encrypting every teacher's token).
9. [ ] **Second sign-in step for super users** (D-053 deferred it).

## Next — BYU

1. **Get DALAA approved at BYU as an LTI tool:** the security and privacy
   review (`SECURITY-AND-DATA.md`), FERPA, who installs the two developer keys.
2. **Choose the AI provider BYU approves** for student work, with
   no-training and no-retention terms.
3. **Retention and deletion:** how long student work is kept after a term,
   and removing a student's data on request.
4. **Move to a BYU server** (Node + Postgres, the standalone build): backups,
   monitoring, then point the Canvas keys at it.
5. **Accessibility review** (WCAG 2.2 AA) of the student screens.

## Later — after the pilot

Parent: #35. Each theme is one issue with a checklist.

| Theme | Includes | Board |
|---|---|---|
| Teams & TeamProof | Canvas group sync, team submissions, membership snapshots, peer evaluation, team grades with individual adjustments | #50 |
| Roles & permissions | TA, course designer, support; section-scoped access; overrides; substitutes; view-as-student; full audit | #51 |
| Authoring & reuse | Import from another course, course copy, archive/restore, draft vs. published versions | #52 |
| AI content builders | Rubrics, objectives, question variants, scenarios, feedback rules, accessibility checker, quality review, convert materials | #53 |
| Material grounding | Linked sources, citations/page refs, versioned source snapshots, AI source allowlist | #54 |
| Student experience | WCAG 2.2 AA audit, mobile polish, hints/retries/timers controls, accommodation overrides | #55 |
| Readiness & pretests | Diagnostic pretests, prerequisites, branching/exemption, pre vs. post | #56 |
| AI & prompt mgmt | Done 2026-12-07 (D-053, D-056, D-057): departments pay for AI with budgets set in the admin portal (warn, or an optional hard stop), the DALAA team's model list and departments' picks, daily messages per student, usage read-only on Setup → AI and usage; a teacher's own OpenRouter key where allowed. Still to come: a school's own key (BYU) above its teachers, card payments, prompt tests, model comparison, rollback | #57 |
| Review & disputes | Review-queue states, annotations, retry/evidence requests, disputes, confidence indicators | #58 |
| Monitoring & alerts | Neutral focus/screen-switch events, thresholds, live dashboard | #59 |
| Analytics & research | By objective/question, misconceptions, cross-section, AI vs. instructor, de-identified export | #60 |
| Notifications | Reminders, review/failure alerts, feedback-ready notices | #61 |
| Reliability at scale | Job queues, concurrency, load testing, ops dashboards, DR | #62 |
| Data portability | Full course export, archival reports, restore testing, retention schedules, student record access | #63 |
| Admin & support | Feature flags, troubleshooting, health dashboards, support queue, config history | #64 |
| Canvas quiz import | After BYU confirms Classic vs. New Quizzes | #28 |
| Convert between tools | Explicit schema mappings (D-009) | #29 |

## Beyond BYU (distant)

Only once the pilot proves the product.

| Theme | Includes | Board |
|---|---|---|
| Other institutions | Several Canvas registrations, per-school settings and approved models | #30, #66, #67 |
| LTI extras | Canvas group sync | #2 |
| Other LMSs | Blackboard, Moodle, Brightspace, Schoology, Sakai, Open LMS (listed "Coming soon" on the public site, D-059). Four pieces: each platform's own endpoints in `lti_platforms` (not Canvas paths from env), LTI Dynamic Registration, standard claims instead of `$Canvas.*` custom fields (department from something other than the Canvas account), and LMS-neutral wording. The Canvas REST features (importing Pages and Files, creating assignments) stay Canvas-only. Moodle first: it runs locally for free | #68 |

---

## Explicitly not planned

- Automatic grade posting or automatic roster deletion — ever.
- AI making misconduct determinations — ever.
- Charging for setup (S-003 / D-006).
- One everything-app (S-001 / D-001).

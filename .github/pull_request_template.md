## What and why

<!-- What changes for a teacher or student, and why. Link the feedback report or decision (D-0xx) if there is one. -->

## How it was checked

- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass (Node 22)
- [ ] UI changes checked in a browser at desktop width and 390px
- [ ] A migration, if any, is additive only (new table/index or nullable column), with `enable row level security` on new tables
- [ ] A line in `src/help/release-notes.ts` for whoever will notice (teachers, admins, the DALAA team, or the website)

<!-- Nothing anyone sees changed? Replace this comment with a line like:
Release note: none, a refactor with no visible change
CI's release-note check needs the line or a release note. -->
- [ ] A product decision has a dated bullet in `docs/DECISIONS.md`

<!-- Contributors other than Nathan: don't merge. Nathan reviews and merges (CLAUDE.md). -->

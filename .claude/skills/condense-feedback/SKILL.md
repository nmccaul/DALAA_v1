---
name: condense-feedback
description: Review every open DALAA feedback report, resolve the ones shipped work already answers, and combine the ones that ask for the same thing. Use when the user says "/condense-feedback", "condense feedback", "clean up the feedback list", or "close what's already fixed and merge duplicates".
---

# condense-feedback: shrink the open feedback list honestly

The open list (`npm run feedback -- list`) grows with reports that later work
already answered, and with several people asking for the same thing in
different words. This skill closes the first kind and combines the second,
so what's left is a true list of what's still wanted. D-030 item 5.

**Production is the real list.** Use `--prod` on every command (Nathan's
sessions only; contributors stop and ask). Never run SQL by hand against
production: read and change reports only through `npm run feedback`.
Use Node 22 (`$HOME/.nvm/versions/node/v22.*/bin` on PATH). `$SCRATCH` below is
the session's scratchpad directory.

If the user's request already says to close and combine ("close the solved
ones, combine the similar ones"), that is the yes in step 5: show the plan
in your reply and apply it without asking again.

## Procedure

1. **List what's open:**

   ```bash
   npm run -s feedback -- list --prod > "$SCRATCH/open.tsv"
   ```

   A line ending in `[+N similar]` already has N reports combined into it.

2. **Read every report in full**, not just the 80-character start:

   ```bash
   for id in $(cut -f1 "$SCRATCH/open.tsv"); do npm run -s feedback -- show "$id" --prod >/dev/null; done
   ```

   Each lands in `.bugs/<id>/` (gitignored): `report.md` with the note, page,
   reporter, the deployed commit it was sent from, and what the bug loop
   recorded. Look at `screenshot.jpg` whenever the note says "this", "here"
   or "the red box": the picture is often the only place the subject is.

3. **Decide which are already solved.** A report is solved only when you can
   point to what fixed it on `origin/main`:
   - Compare the report's deployed commit and date with
     `git log origin/main` and `src/help/release-notes.ts` after that date.
   - Read the code that the report is about, and check that what they
     asked for is there now. A related change isn't enough: a report with two
     asks is solved only when both are done.
   - A bug the loop marked `in_progress` with a PR is solved only if that PR
     merged and its note says the fix (or the explanation) shipped.
   - Note the **merge commit on main** that shipped it (`git log --merges
     --ancestry-path <commit>..origin/main | tail -1`, or `gh pr view N`).

   Unsure, or only partly done: leave it open and say why in the summary.

4. **Group the ones that ask for the same thing.** Similar means one change
   would answer all of them, not just the same page or the same reporter.
   "Show what I asked the AI to tweak" and "say how it used my request" can
   be one; "folder for materials" and "file-type icons" are two. For each
   group, keep the report with the clearest description (or the bug, or the
   higher priority); the others are combined into it.

5. **Show Nathan the plan before writing anything.** A short table: solved
   (id, what fixed it, merge SHA), combined (keep ← others, the shared ask),
   and what stays open. Wait for a yes; he may move an item.

6. **Apply it:**

   ```bash
   npm run -s feedback -- resolve <id> <merge sha> --prod
   npm run -s feedback -- combine <keep> <other> --prod   # once per other
   ```

   `resolve` also resolves anything combined into that report. `combine`
   refuses a closed report and a "keep" that's itself combined; it moves
   reports already combined into `<other>` over to `<keep>`. Neither command
   deletes anything, and there's no undo command: get the plan right first.

7. **Report back**: how many were open, how many resolved and combined, the
   new count from `list --prod`, and the open items that look most urgent.

## Don'ts

- Don't close a report as Won't fix or Can't reproduce here: that's
  Nathan's call (`record <id> wont_fix` only when he says so).
- Don't resolve with a commit that isn't on `main` and deployed.
- Don't change priorities unless asked (`priority` is triage, D-042).
- Don't build fixes in this pass. Offer `/fix-bug <id>` for the next one.

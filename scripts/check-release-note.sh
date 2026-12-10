#!/usr/bin/env bash
# Every PR updates the release notes (Nathan, 2026-12-09): a PR that changes
# something anyone can see (the app, the public site, the database) adds a
# line to src/help/release-notes.ts, or says in its description why not, on a
# line of its own:
#
#   Release note: none, tests only
#
# PRs that touch only docs, tests, CI or ralph notes pass without either.
# Usage: BASE=<sha> PR_BODY="<description>" scripts/check-release-note.sh
set -euo pipefail

notes="src/help/release-notes.ts"
files=$(git diff --name-only "${BASE:?set BASE to the base commit of the PR}" HEAD)

# What people can see: app code, public files, Next config, migrations. Not tests or test helpers.
visible() { grep -E '^(src/|public/|next[.]config[.]|db/migrations/)' | grep -vE '[.]test[.]tsx?$|^src/test/'; }
seen=$(printf '%s\n' "$files" | visible || true)

if [ -z "$seen" ]; then
  echo "Nothing anyone sees changed (docs, tests, CI or notes only): no release note needed."
  exit 0
fi

if printf '%s\n' "$files" | grep -qx "$notes"; then
  echo "Release note added in $notes."
  exit 0
fi

# "Release note: none" followed by a reason of a few words.
if printf '%s\n' "${PR_BODY:-}" | grep -qiE '^[[:space:]]*release note:[[:space:]]*none[[:space:],.:;—–-]+[^[:space:]].{3,}'; then
  echo "The PR says it needs no release note:"
  printf '%s\n' "${PR_BODY:-}" | grep -iE '^[[:space:]]*release note:' | head -1
  exit 0
fi

echo "This PR changes what people see but adds no release note:" >&2
printf '%s\n' "$seen" | head -20 | sed 's/^/  /' >&2
cat >&2 <<'EOF'

Add a plain-language line to src/help/release-notes.ts under today's date (a plain string is
for teachers; { for: "admins" | "team" | "public", text } for the others).
Or, if nobody would notice, add a line to the PR description such as:
  Release note: none, a refactor with no visible change
EOF
exit 1

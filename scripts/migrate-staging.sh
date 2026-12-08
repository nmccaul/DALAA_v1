#!/usr/bin/env bash
# Applies db/migrations/ to the staging database that previews use (D-058).
# Pulls the Preview environment into a private temp file, uses only
# STAGING_POSTGRES_URL_NON_POOLING (the `dalaa-staging` Supabase resource),
# runs `npm run migrate`, deletes the file. Never prints the URL.
# Run it with migrate-prod.sh when a PR adds a migration, so previews match.
# Needs the DALAA Vercel login (~/.vercel-dalaa).
set -euo pipefail
cd "$(dirname "$0")/.."

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
chmod 700 "$tmp"

vercel -Q ~/.vercel-dalaa env pull "$tmp/preview.env" --environment=preview --yes >/dev/null 2>&1 \
  || { echo "Couldn't pull the Preview env (is the DALAA Vercel login set up?)" >&2; exit 1; }
url="$(grep '^STAGING_POSTGRES_URL_NON_POOLING=' "$tmp/preview.env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')"
[ -n "$url" ] || { echo "STAGING_POSTGRES_URL_NON_POOLING isn't set for Preview (is dalaa-staging connected?)" >&2; exit 1; }

echo "Applying migrations to staging…"
DATABASE_URL="$url" npm run -s migrate

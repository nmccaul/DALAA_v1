#!/usr/bin/env bash
# One-time setup for the nightly backup (.github/workflows/backup.yml, D-058).
# Puts two secrets into the GitHub `backups` environment (usable only by the
# `main` branch): the database URL and the Blob store token. Backups are
# encrypted to .github/backup-public-key.asc; the private key that decrypts
# them is in Nathan's Keychain ("DALAA backup private key"), never here.
# Prints no secret values.
#
#   bash scripts/setup-backup-secrets.sh
#
# Needs the DALAA Vercel login (~/.vercel-dalaa) and `gh` signed in as a repo
# admin. Safe to re-run: it replaces the two secrets.
set -euo pipefail
cd "$(dirname "$0")/.."
repo="nmccaul/DALAA_v1"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
chmod 700 "$tmp"

vercel -Q ~/.vercel-dalaa env pull "$tmp/prod.env" --environment=production --yes >/dev/null 2>&1 \
  || { echo "Couldn't pull production env (is the DALAA Vercel login set up?)" >&2; exit 1; }
val() { { grep "^$1=" "$tmp/prod.env" || true; } | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }

db="$(val POSTGRES_URL_NON_POOLING)"
blob="$(val BLOB_READ_WRITE_TOKEN)"
[ -n "$db" ] || { echo "POSTGRES_URL_NON_POOLING isn't set in production" >&2; exit 1; }
[ -n "$blob" ] || { echo "BLOB_READ_WRITE_TOKEN isn't set in production (is the dalaa-backups store connected?)" >&2; exit 1; }

printf '%s' "$db" | gh secret set BACKUP_DATABASE_URL --env backups --repo "$repo"
printf '%s' "$blob" | gh secret set BACKUP_BLOB_TOKEN --env backups --repo "$repo"
echo "Set BACKUP_DATABASE_URL and BACKUP_BLOB_TOKEN."

echo "Now run the first backup: gh workflow run backup --repo $repo"

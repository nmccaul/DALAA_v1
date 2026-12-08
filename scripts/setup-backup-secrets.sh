#!/usr/bin/env bash
# One-time setup for the nightly backup (.github/workflows/backup.yml, D-058).
# Puts three secrets into the GitHub `backups` environment (usable only by the
# `main` branch), and keeps the encryption passphrase in Vercel's Production
# env too, so a backup can be decrypted later. Prints no secret values.
#
#   bash scripts/setup-backup-secrets.sh
#
# Needs the DALAA Vercel login (~/.vercel-dalaa) and `gh` signed in as a repo
# admin. Safe to re-run: it replaces the secrets (and the passphrase, so older
# backups need the old one — it asks before replacing an existing passphrase).
set -euo pipefail
cd "$(dirname "$0")/.."
repo="nmccaul/DALAA_v1"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
chmod 700 "$tmp"

vercel -Q ~/.vercel-dalaa env pull "$tmp/prod.env" --environment=production --yes >/dev/null 2>&1 \
  || { echo "Couldn't pull production env (is the DALAA Vercel login set up?)" >&2; exit 1; }
val() { grep "^$1=" "$tmp/prod.env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }

db="$(val POSTGRES_URL_NON_POOLING)"
blob="$(val BLOB_READ_WRITE_TOKEN)"
[ -n "$db" ] || { echo "POSTGRES_URL_NON_POOLING isn't set in production" >&2; exit 1; }
[ -n "$blob" ] || { echo "BLOB_READ_WRITE_TOKEN isn't set in production (is the dalaa-backups store connected?)" >&2; exit 1; }

printf '%s' "$db" | gh secret set BACKUP_DATABASE_URL --env backups --repo "$repo"
printf '%s' "$blob" | gh secret set BACKUP_BLOB_TOKEN --env backups --repo "$repo"
echo "Set BACKUP_DATABASE_URL and BACKUP_BLOB_TOKEN."

existing="$(val BACKUP_PASSPHRASE)"
if [ -n "$existing" ]; then
  read -r -p "A backup passphrase already exists. Keep it (k) or make a new one (n)? [k] " answer
  if [ "${answer:-k}" != "n" ]; then
    printf '%s' "$existing" | gh secret set BACKUP_PASSPHRASE --env backups --repo "$repo"
    echo "Kept the existing passphrase."
    exit 0
  fi
  vercel -Q ~/.vercel-dalaa env rm BACKUP_PASSPHRASE production --yes >/dev/null
fi
pass="$(openssl rand -base64 48 | tr -d '\n')"
printf '%s' "$pass" | gh secret set BACKUP_PASSPHRASE --env backups --repo "$repo"
printf '%s' "$pass" | vercel -Q ~/.vercel-dalaa env add BACKUP_PASSPHRASE production >/dev/null
unset pass
echo "Made a new passphrase: in GitHub (for the backup) and Vercel Production as BACKUP_PASSPHRASE (for restores)."
echo "Now run the first backup: gh workflow run backup --repo $repo"

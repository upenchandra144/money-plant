#!/usr/bin/env bash
# Money Plant — Manual PostgreSQL Backup (macOS / Linux)
# Requires `pg_dump` installed locally.
# Reads SUPABASE_DB_URL from environment — NEVER prints or logs credentials.
set -euo pipefail

if [[ -z "${SUPABASE_DB_URL:-}" ]]; then
  echo "Error: SUPABASE_DB_URL environment variable is not set." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump is not installed." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${SCRIPT_DIR}/../backups"
mkdir -p "${BACKUP_DIR}"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/money_plant_${TIMESTAMP}.dump"

echo "Creating compressed PostgreSQL backup (credentials hidden)..."
pg_dump "${SUPABASE_DB_URL}" --format=custom --no-owner --no-privileges --schema=public --file="${OUT_FILE}"

echo "Backup saved to: ${OUT_FILE}"
echo "Note: backups/ is git-ignored. Store an encrypted copy off-site."

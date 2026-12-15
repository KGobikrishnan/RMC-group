#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${DATABASE_URL:?Set DATABASE_URL}"
: "${RMC_BACKUP_DIR:?Set RMC_BACKUP_DIR to a private backup directory outside the repository}"
mkdir -p "$RMC_BACKUP_DIR"
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
temporary=$(mktemp "$RMC_BACKUP_DIR/.rmc-backup-XXXXXX")
trap 'rm -f "$temporary"' EXIT
pg_dump --format=custom --no-owner --no-acl --file="$temporary" "$DATABASE_URL"
pg_restore --list "$temporary" >/dev/null
destination="$RMC_BACKUP_DIR/rmc-$timestamp.dump"
[ ! -e "$destination" ] || { echo "Backup already exists" >&2; exit 1; }
mv "$temporary" "$destination"
echo "Backup created and archive listing verified: $destination"
if [ "${RMC_VERIFY_BACKUP:-false}" = "true" ]; then
  "$(dirname "$0")/verify-backup-isolated.sh" "$destination"
fi

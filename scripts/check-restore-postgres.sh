#!/usr/bin/env bash
set -euo pipefail
: "${RMC_RESTORE_TEST_URL:?Set RMC_RESTORE_TEST_URL to a NEW disposable empty database}"
: "${RMC_RESTORE_TEST_FILE:?Set RMC_RESTORE_TEST_FILE to a backup archive}"
[ -f "$RMC_RESTORE_TEST_FILE" ] || { echo "Backup archive not found" >&2; exit 1; }
# Refuse nonempty databases so a production database cannot be overwritten.
tables=$(psql "$RMC_RESTORE_TEST_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')")
[ "$tables" = "0" ] || { echo "Restore target must be empty" >&2; exit 1; }
pg_restore --exit-on-error --no-owner --no-acl --dbname="$RMC_RESTORE_TEST_URL" "$RMC_RESTORE_TEST_FILE"
psql "$RMC_RESTORE_TEST_URL" -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM projects'

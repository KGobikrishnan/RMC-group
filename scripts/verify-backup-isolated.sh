#!/usr/bin/env bash
set -euo pipefail
umask 077
unset PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD DATABASE_URL
: "${1:?Pass the PostgreSQL custom-format backup path}"
archive=$(realpath "$1")
[ -f "$archive" ] || { echo "Backup archive not found" >&2; exit 1; }
temporary=$(mktemp -d "${TMPDIR:-/tmp}/rmc-restore-XXXXXX")
cleanup() {
  if [ -f "$temporary/data/postmaster.pid" ]; then
    pg_ctl -D "$temporary/data" -m fast -w stop >/dev/null || true
  fi
  rm -rf "$temporary"
}
trap cleanup EXIT
mkdir "$temporary/socket"
initdb -D "$temporary/data" -A trust -U rmc_verify >/dev/null
pg_ctl -D "$temporary/data" -l "$temporary/postgres.log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$temporary/socket' -p 5432" -w start >/dev/null
export PGHOST="$temporary/socket" PGPORT=5432 PGUSER=rmc_verify PGDATABASE=postgres
createdb rmc_verify
pg_restore --exit-on-error --no-owner --no-acl --dbname=rmc_verify "$archive"
psql --dbname=rmc_verify -v ON_ERROR_STOP=1 -Atc 'SELECT count(*) FROM projects' >/dev/null
echo "Backup restored successfully in an isolated PostgreSQL instance."

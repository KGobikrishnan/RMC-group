# Reliability setup

The application uses one calculation engine in `shared/civilCalculator.js`. Deploy the whole repository, including `shared/`, alongside both app directories.

## Validation and tests

- Run `npm ci` in both app directories. Run `npm run typecheck` and `npm test` in backend. Run `npm run typecheck`, `npm run lint`, and `npm run build` in frontend.
- For browser tests run `npx playwright install chromium` followed by `npm run test:e2e` in frontend. Tests use mocked API responses and do not modify a database.
- TypeScript currently checks the new typed contracts and query client. Existing JavaScript screens and calculation code remain JavaScript.
- The API validates the project payload and numeric rates with Zod, with additional recursive limits on estimate data. Property tests exercise fractional dimensions and BOM reconciliation.

## Observability

Set `OTEL_ENABLED=true` and configure an OTLP collector using `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME=rmc-backend` in the backend environment. Request spans exclude bodies, tokens and query strings. Pino writes structured request logs to stdout. Telemetry is off by default. Configure collector retention and access controls separately.

The general API rate limiter defaults to 600 requests per 15 minutes per IP. Set `API_RATE_LIMIT` to tune it. It uses process-local storage. Existing login limits are stored in PostgreSQL. Configure trusted proxy hops to match the actual reverse proxy topology before deployment.

## PostgreSQL backups

Provide PostgreSQL client tools compatible with the server. Create a restricted `rmc-backup` OS account and a private writable backup directory outside the repository. Put `DATABASE_URL` and `RMC_BACKUP_DIR` in a root-readable `/etc/rmc-backup.env`. Adjust the service path and install the service and timer from `ops/` into the systemd unit directory. Then enable the timer with `systemctl enable --now rmc-backup.timer`.

The timer uses the server's local timezone. The backup script verifies the archive listing. Configure encrypted off-site copies, retention and monitoring in your deployment environment. The script does not delete old backups.

Periodically create a new disposable empty PostgreSQL database. Set `RMC_RESTORE_TEST_URL` to its URL and `RMC_RESTORE_TEST_FILE` to a backup path, then run `scripts/check-restore-postgres.sh`. The script refuses targets containing user tables. Remove the disposable database after verification. Never point the restore check at a production database.

The provided systemd service enables `RMC_VERIFY_BACKUP=true`. It restores each backup into a temporary PostgreSQL instance listening on a private Unix socket, checks the projects table, and removes the temporary instance. The service account needs `initdb`, `pg_ctl`, `createdb`, `pg_restore` and `psql` on its PATH. Run it as a non-root user. The verification needs additional temporary disk space.

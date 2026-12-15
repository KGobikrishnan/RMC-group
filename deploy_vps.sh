#!/usr/bin/env bash
set -e

# ==========================================================
# RMC GROUP SUITE - VPS DEPLOYMENT & RESTORE SCRIPT
# Run this script on the VPS after configuring DNS and the TLS reverse proxy.
# ==========================================================

FRONTEND_PORT=8070
BACKEND_PORT=5000
PROJECT_DIR="/var/www/rmc-group"

: "${DATABASE_URL:?Set DATABASE_URL in the deployment environment}"
: "${JWT_SECRET:?Set JWT_SECRET in the deployment environment}"
: "${VITE_API_URL:?Set VITE_API_URL to the public HTTPS API URL}"
: "${CORS_ORIGIN:?Set CORS_ORIGIN to the public HTTPS frontend origin}"
[[ "$DATABASE_URL" =~ ^postgres(ql)?://[^[:space:]]+$ ]] || { echo "DATABASE_URL must be a valid PostgreSQL URL." >&2; exit 1; }
[[ "$JWT_SECRET" =~ ^[A-Za-z0-9_-]{32,}$ ]] || { echo "JWT_SECRET must be at least 32 URL-safe random characters." >&2; exit 1; }
[[ "$VITE_API_URL" == https://* ]] || { echo "VITE_API_URL must use HTTPS." >&2; exit 1; }
[[ "$CORS_ORIGIN" == https://* ]] || { echo "CORS_ORIGIN must use HTTPS." >&2; exit 1; }

echo "============================================"
echo "🚀 Starting RMC Group Suite Setup on VPS"
echo "============================================"

# 1. Database check / optional restore
echo "📦 Step 1: Checking PostgreSQL connection..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'SELECT 1' >/dev/null

# Restore only when explicitly requested; never replay a backup on every deploy.
if [ "${RMC_RESTORE_BACKUP:-false}" = "true" ]; then
    : "${RMC_BACKUP_FILE:?Set RMC_BACKUP_FILE to the private backup path}"
    [ -f "$RMC_BACKUP_FILE" ] || { echo "Backup file was not found." >&2; exit 1; }
    echo "🔄 Restoring the explicitly selected private backup..."
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$RMC_BACKUP_FILE"
    echo "✅ Database restored successfully!"
else
    echo "ℹ️ No restore requested; backend schema initialization will prepare the database."
fi

# 2. Setup Project Directory
echo "📁 Step 2: Preparing ${PROJECT_DIR}..."
mkdir -p "${PROJECT_DIR}"

# 3. Environment files
echo "⚙️ Step 3: Configuring Backend & Frontend Environment..."

cat > "${PROJECT_DIR}/backend/.env" <<EOF
PORT=${BACKEND_PORT}
DATABASE_URL=${DATABASE_URL}
JWT_SECRET=${JWT_SECRET}
CORS_ORIGIN=${CORS_ORIGIN}
NODE_ENV=production
EOF
chmod 600 "${PROJECT_DIR}/backend/.env"

# 4. Install Dependencies & Build
echo "📦 Step 4: Installing backend packages..."
cd "${PROJECT_DIR}/backend"
npm ci --omit=dev

echo "📦 Installing frontend & Building production bundle..."
cd ${PROJECT_DIR}/frontend
cat > .env.production <<EOF
VITE_API_URL=${VITE_API_URL}
EOF
npm ci
npm run build

# 5. PM2 Process Management
echo "🚀 Step 5: Configuring PM2 for Backend & Frontend..."
npm install -g serve pm2

pm2 delete rmc-backend || true
pm2 delete rmc-frontend || true

# Start backend
cd "${PROJECT_DIR}/backend"
pm2 start src/bootstrap.js --name "rmc-backend"

# Serve frontend build on port 8070 (already open in UFW)
cd "${PROJECT_DIR}/frontend"
pm2 start "npx serve -s dist -l 127.0.0.1:${FRONTEND_PORT}" --name "rmc-frontend"

pm2 save

# 6. Verify UFW Firewall Rules
echo "🛡️ Step 6: Verifying Firewall ports..."
ufw allow 443/tcp
ufw reload

echo "============================================"
echo "🎉 DEPLOYMENT COMPLETE!"
echo "🌐 Frontend URL: ${CORS_ORIGIN} (configure TLS reverse proxy to 127.0.0.1:${FRONTEND_PORT})"
echo "🔌 Backend API:  ${VITE_API_URL} (proxy to 127.0.0.1:${BACKEND_PORT})"
echo "============================================"


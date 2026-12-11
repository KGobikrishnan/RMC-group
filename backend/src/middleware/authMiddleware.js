import jwt from 'jsonwebtoken';
import { createHmac } from 'crypto';
import { pool } from '../config/db.js';

const MAX_LOGIN_ATTEMPTS_PER_USER = 8;
let requestsSinceCleanup = 0;

function getLoginAttemptKey(value) {
  return createHmac('sha256', getJwtSecret()).update(value).digest('hex');
}

async function recordLoginAttempt(key) {
  const result = await pool.query(`
    INSERT INTO login_attempts (attempt_key, attempts, window_started_at)
    VALUES ($1, 1, CURRENT_TIMESTAMP)
    ON CONFLICT (attempt_key) DO UPDATE SET
      attempts = CASE
        WHEN login_attempts.window_started_at < CURRENT_TIMESTAMP - INTERVAL '15 minutes' THEN 1
        ELSE login_attempts.attempts + 1
      END,
      window_started_at = CASE
        WHEN login_attempts.window_started_at < CURRENT_TIMESTAMP - INTERVAL '15 minutes' THEN CURRENT_TIMESTAMP
        ELSE login_attempts.window_started_at
      END
    RETURNING attempts
  `, [key]);
  return result.rows[0].attempts;
}

export function getJwtSecret() {
  if (process.env.JWT_SECRET && (process.env.NODE_ENV !== 'production' || process.env.JWT_SECRET.length >= 32)) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must contain at least 32 characters in production.');
  }
  return 'rmc_dev_only_jwt_secret_change_in_prod';
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Administrator permission is required for this action.' });
  }
  return next();
}

export async function loginRateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  const ipKey = getLoginAttemptKey(`ip:${ip}`);
  const userKey = getLoginAttemptKey(`user:${ip}:${username}`);

  try {
    const [ipAttempts, userAttempts] = await Promise.all([
      recordLoginAttempt(ipKey),
      recordLoginAttempt(userKey),
    ]);
    requestsSinceCleanup += 1;
    if (requestsSinceCleanup % 1000 === 0) {
      pool.query("DELETE FROM login_attempts WHERE window_started_at < CURRENT_TIMESTAMP - INTERVAL '1 day'")
        .catch((error) => console.error('Login limiter cleanup failed:', error));
    }
    if (ipAttempts > MAX_LOGIN_ATTEMPTS_PER_USER * 20 || userAttempts > MAX_LOGIN_ATTEMPTS_PER_USER) {
      return res.status(429).json({ success: false, error: 'Too many login attempts. Try again later.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function clearLoginAttempts(req) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  await pool.query('DELETE FROM login_attempts WHERE attempt_key = $1', [getLoginAttemptKey(`user:${ip}:${username}`)]);
}


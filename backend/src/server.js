import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { rateLimit } from 'express-rate-limit';
import { requestTelemetry, stopTelemetry } from './telemetry.js';
import { ensurePostgresRunning } from './config/ensurePostgres.js';
import { pool } from './config/db.js';
import { initDatabase } from './config/schema.js';
import { runMigrations } from './config/migrations.js';
import projectRoutes from './routes/projectRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import authRoutes from './routes/authRoutes.js';
import materialRoutes from './routes/materialRoutes.js';
import { getJwtSecret } from './middleware/authMiddleware.js';

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';
const allowedOrigins = (process.env.CORS_ORIGIN || (isProduction ? '' : 'http://localhost:5173,http://127.0.0.1:5173'))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (isProduction && allowedOrigins.length === 0) {
  throw new Error('CORS_ORIGIN must list the production frontend origin(s).');
}
if (isProduction) getJwtSecret();

// Middleware
app.disable('x-powered-by');
app.use(requestTelemetry);
app.use(helmet());
app.use(pinoHttp({
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, path: req.url?.split('?')[0] }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers.set-cookie'],
}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction && req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    return callback(null, allowedOrigins.includes(origin));
  },
  credentials: true,
}));
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT) || 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || process.env.NODE_ENV === 'test',
  message: { success: false, error: 'Too many requests. Try again later.' },
}));
if (isProduction) app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb', strict: true }));

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT NOW() as current_time, current_database() as database');
    res.json({
      status: 'healthy',
      service: 'RMC Civil Estimation Backend',
      database: 'connected'
    });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(503).json({ status: 'unhealthy', error: 'Database health check failed.' });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api', (req, res) => res.status(404).json({ success: false, error: 'API route not found.' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: 'Request body is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, error: 'Request body must be valid JSON.' });
  }
  console.error('Unhandled request error:', err);
  return res.status(500).json({ success: false, error: 'An unexpected server error occurred.' });
});

// Start server and initialize PostgreSQL
async function startServer() {
  try {
    // Only auto-spawn local dev cluster if not configured via DATABASE_URL or DB_HOST in production
    const useExternalDatabase = isProduction || !!process.env.DATABASE_URL || (process.env.DB_HOST && process.env.DB_HOST !== 'localhost' && !process.env.DB_HOST.includes('.pgsockets'));
    if (!useExternalDatabase && process.env.AUTO_START_LOCAL_POSTGRES !== 'false') {
      await ensurePostgresRunning();
    }
    await initDatabase();
    await runMigrations();
    const onListen = () => {
      console.log(`🚀 RMC Backend Server running on http://localhost:${PORT}`);
    };
    const server = isProduction ? app.listen(PORT, '127.0.0.1', onListen) : app.listen(PORT, onListen);
    let closing = false;
    for (const signal of ['SIGTERM', 'SIGINT']) {
      process.once(signal, () => {
        if (closing) return;
        closing = true;
        const timeout = setTimeout(() => process.exit(1), 10000);
        timeout.unref();
        server.close(async () => {
          try {
            await pool.end();
            await stopTelemetry();
            clearTimeout(timeout);
            process.exit(0);
          } catch (error) {
            console.error('Shutdown failed', error);
            process.exit(1);
          }
        });
      });
    }
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();


import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { ensurePostgresRunning } from './config/ensurePostgres.js';
import { pool } from './config/db.js';
import { initDatabase } from './config/schema.js';
import projectRoutes from './routes/projectRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import authRoutes from './routes/authRoutes.js';
import materialRoutes from './routes/materialRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT NOW() as current_time, current_database() as database');
    res.json({
      status: 'healthy',
      service: 'RMC Civil Estimation Backend',
      database: dbRes.rows[0].database,
      db_time: dbRes.rows[0].current_time
    });
  } catch (err) {
    res.status(500).json({ status: 'unhealthy', error: err.message });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/materials', materialRoutes);

// Start server and initialize PostgreSQL
async function startServer() {
  try {
    // Only auto-spawn local dev cluster if not configured via DATABASE_URL or DB_HOST in production
    const isProduction = process.env.NODE_ENV === 'production' || !!process.env.DATABASE_URL || (process.env.DB_HOST && process.env.DB_HOST !== 'localhost' && !process.env.DB_HOST.includes('.pgsockets'));
    if (!isProduction && process.env.AUTO_START_LOCAL_POSTGRES !== 'false') {
      await ensurePostgresRunning();
    }
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`🚀 RMC Backend Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();


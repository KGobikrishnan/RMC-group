import { pool } from '../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { clearLoginAttempts, getJwtSecret } from '../middleware/authMiddleware.js';

// POST /api/auth/login
export async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (typeof username !== 'string' || !username.trim() || username.length > 100 ||
        typeof password !== 'string' || password.length === 0 || password.length > 1024) {
      return res.status(400).json({ 
        success: false, 
        error: 'A username of up to 100 characters and a password of up to 1024 characters are required.'
      });
    }

    const result = await pool.query('SELECT * FROM users WHERE username = $1', [username.trim()]);
    
    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid username or password' 
      });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid username or password' 
      });
    }

    await clearLoginAttempts(req);

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: 'Unable to complete login right now.' });
  }
}

// GET /api/auth/me
export async function getMe(req, res) {
  try {
    const result = await pool.query('SELECT id, username, full_name, role FROM users WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error('Current user lookup failed:', err);
    return res.status(500).json({ success: false, error: 'Unable to load the current user.' });
  }
}


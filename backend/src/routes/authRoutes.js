import express from 'express';
import { login, getMe } from '../controllers/authController.js';
import { loginRateLimit, requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', loginRateLimit, login);
router.get('/me', requireAuth, getMe);

export default router;


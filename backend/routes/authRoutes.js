import express from 'express';
import { register, login, googleLogin, refreshTokenHandler, logout, getMe } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Public routes (rate limited)
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/google', authLimiter, googleLogin);
router.post('/refresh', refreshTokenHandler);

// Protected routes
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

export default router;

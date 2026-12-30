import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

// ==========================================
// JWT AUTH MIDDLEWARE
// Verifies the JWT access token from Authorization header
// Also supports ?token= query param for streaming endpoints
// ==========================================
export const protect = async (req, res, next) => {
  try {
    let token;

    // 1. Check Authorization header: "Bearer <token>"
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    // 2. Fallback: check query param (for streaming URLs)
    else if (req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    // 3. Verify the JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Fetch user from DB (exclude password)
    const user = await User.findById(decoded.id).select('-password -refreshTokens');

    if (!user) {
      return res.status(401).json({ message: 'User not found, token invalid' });
    }

    // 5. Attach user to request object for downstream use
    req.user = user;
    next();

  } catch (error) {
    console.error('Auth middleware error:', error.message);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired, please refresh' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' });
    }

    res.status(401).json({ message: 'Not authorized' });
  }
};
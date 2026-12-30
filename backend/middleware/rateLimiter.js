import rateLimit from 'express-rate-limit';

// ==========================================
// RATE LIMITERS — Protect against abuse
// ==========================================

// General API rate limiter — 1000 requests per 15 minutes
// Video streaming is not counted: one lecture alone needs hundreds of small requests
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  skip: (req) => req.path.startsWith('/stream/'),
  message: { message: 'Too many requests, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false
});

// Auth endpoints — stricter: 10 requests per 15 minutes
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many auth attempts, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false
});

// Upload endpoints — very strict: 10 uploads per hour
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { message: 'Upload limit reached, please try again after an hour' },
  standardHeaders: true,
  legacyHeaders: false
});

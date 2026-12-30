import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

// Config & Database
import connectDB from './config/db.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import lectureRoutes from './routes/lectureRoutes.js';
import streamRoutes from './routes/streamRoutes.js';
import progressRoutes from './routes/progressRoutes.js';

// Middleware
import { generalLimiter } from './middleware/rateLimiter.js';

// Workers
import initVideoWorker from './workers/videoWorker.js';

// ==========================================
// INITIALIZATION
// ==========================================
dotenv.config();
connectDB();

const app = express();

// Hosting services sit in front of the app. Without this, every visitor looks like
// the same person and they all share one request limit.
if (process.env.NODE_ENV !== 'development') app.set('trust proxy', 1);

// ==========================================
// GLOBAL MIDDLEWARE
// ==========================================

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow cross-origin streaming
  contentSecurityPolicy: false // Disable CSP for video streaming
}));

// CORS — Allow the frontend addresses set in the environment
const allowedOrigins = [
  process.env.FRONTEND_DOMAIN,
  process.env.FRONTEND_GDOMAIN,
  process.env.FRONTEND_GLOBE_DOMAIN
].filter(Boolean).map((origin) => origin.trim().replace(/\/+$/, ''));

app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Rate limiting (applied globally, specific limits on individual routes)
app.use('/api/', generalLimiter);

// ==========================================
// API ROUTES
// ==========================================
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/courses/:courseId/lectures', lectureRoutes);
app.use('/api/stream', streamRoutes);
app.use('/api', progressRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// ==========================================
// ERROR HANDLING
// ==========================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.message);

  // Multer file size error
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'File too large. Maximum size is 2GB.' });
  }

  // Multer file type error
  if (err.message && err.message.includes('not allowed')) {
    return res.status(415).json({ message: err.message });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ message: 'Validation Error', errors: messages });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate entry found' });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// ==========================================
// START SERVER & WORKERS
// ==========================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`\n🚀 Server running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🌐 Frontend URL: ${allowedOrigins.join(', ') || 'http://localhost:5173'}`);
  console.log('');

  // Initialize background video processing worker
  initVideoWorker();
});

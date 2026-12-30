import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/generateToken.js';
import { OAuth2Client } from 'google-auth-library';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ==========================================
// REGISTER — Email/Password
// POST /api/auth/register
// ==========================================
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }

  // Check if user already exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return res.status(409).json({ message: 'User with this email already exists' });
  }

  // Create user (password hashed via pre-save hook)
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role: role === 'teacher' ? 'teacher' : 'student', // Only allow student/teacher on registration
    isVerified: true
  });

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Store refresh token
  user.refreshTokens.push({
    token: refreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  });
  user.lastLogin = new Date();
  await user.save();

  res.status(201).json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    accessToken,
    refreshToken
  });
});

// ==========================================
// LOGIN — Email/Password
// POST /api/auth/login
// ==========================================
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  // Find user with password field included
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  if (!user.password) {
    return res.status(401).json({ message: 'This account uses Google login. Please sign in with Google.' });
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Store refresh token and clean expired ones
  user.cleanExpiredTokens();
  user.refreshTokens.push({
    token: refreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
  user.lastLogin = new Date();
  await user.save();

  res.json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    accessToken,
    refreshToken
  });
});

// ==========================================
// GOOGLE LOGIN — Social OAuth
// POST /api/auth/google
// ==========================================
export const googleLogin = asyncHandler(async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ message: 'Google credential token is required' });
  }

  // Verify Google token
  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID
  });

  const payload = ticket.getPayload();
  const { sub: googleId, email, name, picture } = payload;

  // Find or create user
  let user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    // New Google user — create account
    user = await User.create({
      name,
      email: email.toLowerCase(),
      googleId,
      avatar: picture || '',
      isGoogleUser: true,
      isVerified: true,
      role: 'student' // Default role for Google sign-ups
    });
  } else {
    // Existing user — update Google info if needed
    if (!user.googleId) {
      user.googleId = googleId;
      user.isGoogleUser = true;
    }
    if (picture && !user.avatar) user.avatar = picture;
    if (name && !user.name) user.name = name;
  }

  // Generate JWT tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  user.cleanExpiredTokens();
  user.refreshTokens.push({
    token: refreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
  user.lastLogin = new Date();
  await user.save();

  res.json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
    accessToken,
    refreshToken
  });
});

// ==========================================
// REFRESH TOKEN — Get new access token
// POST /api/auth/refresh
// ==========================================
export const refreshTokenHandler = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ message: 'Refresh token is required' });
  }

  // Verify refresh token
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired refresh token' });
  }

  // Find user and verify stored token
  const user = await User.findById(decoded.id);
  if (!user) {
    return res.status(401).json({ message: 'User not found' });
  }

  const storedToken = user.refreshTokens.find(rt => rt.token === refreshToken);
  if (!storedToken || storedToken.expiresAt < new Date()) {
    return res.status(401).json({ message: 'Refresh token expired or revoked' });
  }

  // Generate new access token
  const newAccessToken = generateAccessToken(user);

  res.json({ accessToken: newAccessToken });
});

// ==========================================
// LOGOUT — Invalidate refresh token
// POST /api/auth/logout
// ==========================================
export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken && req.user) {
    // Remove the specific refresh token
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: { token: refreshToken } }
    });
  }

  res.json({ message: 'Logged out successfully' });
});

// ==========================================
// GET ME — Return current user profile
// GET /api/auth/me
// ==========================================
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-refreshTokens');

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  res.json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    createdAt: user.createdAt
  });
});

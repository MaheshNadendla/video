import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// ==========================================
// USER MODEL — Supports email/password + Google OAuth
// Roles: admin, teacher, student
// ==========================================
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    minlength: [6, 'Password must be at least 6 characters'],
    select: false // Never return password in queries by default
  },
  avatar: {
    type: String,
    default: ''
  },
  role: {
    type: String,
    enum: ['admin', 'teacher', 'student'],
    default: 'student'
  },

  // Google OAuth fields
  googleId: { type: String, sparse: true },
  isGoogleUser: { type: Boolean, default: false },

  // Refresh tokens — supports multiple devices
  refreshTokens: [{
    token: String,
    createdAt: { type: Date, default: Date.now },
    expiresAt: Date
  }],

  isVerified: { type: Boolean, default: false },
  lastLogin: { type: Date }

}, { timestamps: true });

// ==========================================
// PRE-SAVE HOOK — Hash password before saving
// ==========================================
userSchema.pre('save', async function () {
  // Only hash if password field was modified and exists
  if (!this.isModified('password') || !this.password) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// ==========================================
// INSTANCE METHODS
// ==========================================

// Compare entered password with hashed password in DB
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Clean up expired refresh tokens
userSchema.methods.cleanExpiredTokens = function () {
  this.refreshTokens = this.refreshTokens.filter(
    (rt) => rt.expiresAt > new Date()
  );
};

const User = mongoose.model('User', userSchema);
export default User;
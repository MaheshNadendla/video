import mongoose from 'mongoose';

// ==========================================
// PROGRESS MODEL — Tracks student watch progress per lecture
// Used for resume playback and course completion tracking
// ==========================================
const progressSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lecture: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lecture',
    required: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true
  },

  // Watch state
  watchedDuration: { type: Number, default: 0 },   // seconds watched
  totalDuration: { type: Number, default: 0 },       // total lecture duration
  percentage: { type: Number, default: 0, min: 0, max: 100 },
  isCompleted: { type: Boolean, default: false },

  // Resume point — where to continue from
  lastPosition: { type: Number, default: 0 } // seconds

}, {
  timestamps: true
});

// One progress record per student per lecture
progressSchema.index({ student: 1, lecture: 1 }, { unique: true });
progressSchema.index({ student: 1, course: 1 });

const Progress = mongoose.model('Progress', progressSchema);
export default Progress;

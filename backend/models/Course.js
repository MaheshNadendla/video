import mongoose from 'mongoose';

// ==========================================
// COURSE MODEL — Rich schema with instructor relationship
// ==========================================
const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Course title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true
  },
  description: {
    type: String,
    default: '',
    maxlength: [5000, 'Description cannot exceed 5000 characters']
  },
  category: {
    type: String,
    default: 'General',
    trim: true
  },
  tags: [{ type: String, trim: true }],

  // Instructor reference — the teacher who created this course
  instructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Instructor is required']
  },

  thumbnailUrl: {
    type: String,
    default: ''
  },

  // Publishing
  isPublished: { type: Boolean, default: false },
  isFree: { type: Boolean, default: true },

  // Computed stats (updated when lectures change)
  totalLectures: { type: Number, default: 0 },
  totalDuration: { type: Number, default: 0 }, // in seconds
  enrollmentCount: { type: Number, default: 0 }

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ==========================================
// VIRTUAL — Get all lectures for this course
// ==========================================
courseSchema.virtual('lectures', {
  ref: 'Lecture',
  localField: '_id',
  foreignField: 'courseId',
  justOne: false
});

// ==========================================
// PRE-SAVE — Auto-generate slug from title
// ==========================================
courseSchema.pre('save', function () {
  if (this.isModified('title')) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      + '-' + Date.now().toString(36);
  }
});

// Index for text search
courseSchema.index({ title: 'text', description: 'text', tags: 'text' });
courseSchema.index({ instructor: 1 });
courseSchema.index({ isPublished: 1 });

const Course = mongoose.model('Course', courseSchema);
export default Course;
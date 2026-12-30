import mongoose from 'mongoose';

// ==========================================
// LECTURE MODEL — Stores video processing metadata & Drive file IDs
// This replaces the old Lesson model
// ==========================================
const lectureSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Lecture title is required'],
    trim: true,
    maxlength: [300, 'Title cannot exceed 300 characters']
  },
  description: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    required: true,
    default: 0
  },
  duration: {
    type: Number, // in seconds
    default: 0
  },

  // Parent course reference
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Course ID is required']
  },

  // ==========================================
  // UPLOAD & PROCESSING STATUS
  // ==========================================
  uploadStatus: {
    type: String,
    enum: ['pending', 'uploading', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  processingProgress: {
    type: Number, // 0-100
    default: 0
  },
  processingError: {
    type: String,
    default: ''
  },

  // Original file info
  originalFile: {
    filename: String,
    size: Number, // bytes
    mimeType: String
  },

  // ==========================================
  // GOOGLE DRIVE FILE IDs — After processing
  // ==========================================

  // Video-only stream (no audio)
  videoStream: {
    driveFileId: { type: String, default: '' },
    mimeType: { type: String, default: 'video/mp4' },
    size: { type: Number, default: 0 }
  },

  // Audio-only stream
  audioStream: {
    driveFileId: { type: String, default: '' },
    mimeType: { type: String, default: 'audio/mp4' },
    size: { type: Number, default: 0 }
  },

  // HLS streaming files
  hlsStream: {
    masterPlaylistId: { type: String, default: '' },
    segmentIds: [{ type: String }],
    driveFolderId: { type: String, default: '' }
  },

  // Thumbnail
  thumbnail: {
    driveFileId: { type: String, default: '' },
    url: { type: String, default: '' }
  },

  // Video metadata from FFmpeg probe
  videoMeta: {
    width: Number,
    height: Number,
    codec: String,
    bitrate: Number,
    fps: Number
  },

  // Flags
  isFree: { type: Boolean, default: false } // Preview lecture

}, {
  timestamps: true
});

// ==========================================
// INDEXES
// ==========================================
lectureSchema.index({ courseId: 1, order: 1 });
lectureSchema.index({ uploadStatus: 1 });

const Lecture = mongoose.model('Lecture', lectureSchema);
export default Lecture;

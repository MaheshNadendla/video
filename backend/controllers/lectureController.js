import Lecture from '../models/Lecture.js';
import Course from '../models/Course.js';
import asyncHandler from '../utils/asyncHandler.js';
import videoQueue from '../services/queueService.js';
import mongoose from 'mongoose';

// ==========================================
// GET LECTURES — By course ID
// GET /api/courses/:courseId/lectures
// ==========================================
export const getLectures = asyncHandler(async (req, res) => {
  const lectures = await Lecture.find({ courseId: req.params.courseId })
    .select('title order duration uploadStatus processingProgress videoStream audioStream thumbnail isFree')
    .sort({ order: 1 });

  res.json(lectures);
});

// ==========================================
// GET SINGLE LECTURE
// GET /api/courses/:courseId/lectures/:id
// ==========================================
export const getLecture = asyncHandler(async (req, res) => {
  const lecture = await Lecture.findOne({
    _id: req.params.id,
    courseId: req.params.courseId
  });

  if (!lecture) {
    return res.status(404).json({ message: 'Lecture not found' });
  }

  res.json(lecture);
});

// ==========================================
// CREATE LECTURE — Teacher only
// POST /api/courses/:courseId/lectures
// ==========================================
export const createLecture = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  // Check ownership
  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized' });
  }

  const { title, description, isFree } = req.body;

  // Get next order number
  const lastLecture = await Lecture.findOne({ courseId: course._id }).sort({ order: -1 });
  const order = lastLecture ? lastLecture.order + 1 : 1;

  const lecture = await Lecture.create({
    title: title || `Lecture ${order}`,
    description: description || '',
    order,
    courseId: course._id,
    isFree: isFree || false,
    uploadStatus: 'pending'
  });

  res.status(201).json(lecture);
});

// ==========================================
// UPDATE LECTURE
// PUT /api/courses/:courseId/lectures/:id
// ==========================================
export const updateLecture = asyncHandler(async (req, res) => {
  const lecture = await Lecture.findOne({
    _id: req.params.id,
    courseId: req.params.courseId
  });

  if (!lecture) {
    return res.status(404).json({ message: 'Lecture not found' });
  }

  const allowedFields = ['title', 'description', 'isFree'];
  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) lecture[field] = req.body[field];
  });

  await lecture.save();
  res.json(lecture);
});

// ==========================================
// DELETE LECTURE
// DELETE /api/courses/:courseId/lectures/:id
// ==========================================
export const deleteLecture = asyncHandler(async (req, res) => {
  const lecture = await Lecture.findOneAndDelete({
    _id: req.params.id,
    courseId: req.params.courseId
  });

  if (!lecture) {
    return res.status(404).json({ message: 'Lecture not found' });
  }

  // Re-order remaining lectures
  await Lecture.updateMany(
    { courseId: req.params.courseId, order: { $gt: lecture.order } },
    { $inc: { order: -1 } }
  );

  // Update course stats
  const count = await Lecture.countDocuments({ courseId: req.params.courseId, uploadStatus: 'completed' });
  await Course.findByIdAndUpdate(req.params.courseId, { totalLectures: count });

  res.json({ message: 'Lecture deleted' });
});

// ==========================================
// REORDER LECTURES
// PUT /api/courses/:courseId/lectures/reorder
// Body: { lectureIds: ['id1', 'id2', 'id3'] }
// ==========================================
export const reorderLectures = asyncHandler(async (req, res) => {
  const { lectureIds } = req.body;

  if (!Array.isArray(lectureIds)) {
    return res.status(400).json({ message: 'lectureIds array is required' });
  }

  const bulkOps = lectureIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id, courseId: req.params.courseId },
      update: { order: index + 1 }
    }
  }));

  await Lecture.bulkWrite(bulkOps);

  const updated = await Lecture.find({ courseId: req.params.courseId }).sort({ order: 1 });
  res.json(updated);
});

// ==========================================
// UPLOAD VIDEO — Teacher uploads video for a lecture
// POST /api/courses/:courseId/lectures/:id/upload
// Multer middleware handles the file before this runs
// ==========================================
export const uploadVideo = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No video file uploaded' });
  }

  const lecture = await Lecture.findOne({
    _id: req.params.id,
    courseId: req.params.courseId
  });

  if (!lecture) {
    return res.status(404).json({ message: 'Lecture not found' });
  }

  // Update lecture with file info
  lecture.uploadStatus = 'uploading';
  lecture.originalFile = {
    filename: req.file.originalname,
    size: req.file.size,
    mimeType: req.file.mimetype
  };
  await lecture.save();

  // Queue video processing job
  const job = await videoQueue.add({
    lectureId: lecture._id.toString(),
    courseId: req.params.courseId,
    filePath: req.file.path
  }, { attempts: 3 });

  console.log(`📥 Video upload queued: Job #${job.id} for lecture "${lecture.title}"`);

  res.json({
    message: 'Video uploaded and queued for processing',
    lectureId: lecture._id,
    jobId: job.id,
    uploadStatus: 'uploading'
  });
});

// ==========================================
// GET PROCESSING STATUS
// GET /api/courses/:courseId/lectures/:id/status
// ==========================================
export const getProcessingStatus = asyncHandler(async (req, res) => {
  const lecture = await Lecture.findOne({
    _id: req.params.id,
    courseId: req.params.courseId
  }).select('uploadStatus processingProgress processingError title');

  if (!lecture) {
    return res.status(404).json({ message: 'Lecture not found' });
  }

  res.json({
    lectureId: lecture._id,
    title: lecture.title,
    status: lecture.uploadStatus,
    progress: lecture.processingProgress,
    error: lecture.processingError
  });
});

import Progress from '../models/Progress.js';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import asyncHandler from '../utils/asyncHandler.js';

// ==========================================
// SAVE PROGRESS — Update watch position
// POST /api/progress
// Body: { lectureId, courseId, watchedDuration, totalDuration, lastPosition }
// ==========================================
export const saveProgress = asyncHandler(async (req, res) => {
  const { lectureId, courseId, watchedDuration, totalDuration, lastPosition } = req.body;

  if (!lectureId || !courseId) {
    return res.status(400).json({ message: 'lectureId and courseId are required' });
  }

  const percentage = totalDuration > 0 ? Math.min(Math.round((watchedDuration / totalDuration) * 100), 100) : 0;
  const isCompleted = percentage >= 90; // Mark complete at 90%

  const progress = await Progress.findOneAndUpdate(
    { student: req.user._id, lecture: lectureId },
    {
      student: req.user._id,
      lecture: lectureId,
      course: courseId,
      watchedDuration: watchedDuration || 0,
      totalDuration: totalDuration || 0,
      percentage,
      isCompleted,
      lastPosition: lastPosition || 0
    },
    { upsert: true, new: true }
  );

  res.json(progress);
});

// ==========================================
// GET COURSE PROGRESS — All lectures for a course
// GET /api/progress/:courseId
// ==========================================
export const getCourseProgress = asyncHandler(async (req, res) => {
  const progress = await Progress.find({
    student: req.user._id,
    course: req.params.courseId
  }).select('lecture watchedDuration totalDuration percentage isCompleted lastPosition');

  // Calculate overall course completion
  const total = progress.length;
  const completed = progress.filter(p => p.isCompleted).length;
  const overallPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  res.json({
    progress,
    overall: { total, completed, percentage: overallPercentage }
  });
});

// ==========================================
// GET RESUME DATA — Last watched lecture
// GET /api/progress/resume/:courseId
// ==========================================
export const getResumeData = asyncHandler(async (req, res) => {
  const lastProgress = await Progress.findOne({
    student: req.user._id,
    course: req.params.courseId,
    isCompleted: false
  })
    .sort({ updatedAt: -1 })
    .populate('lecture', 'title order');

  res.json(lastProgress || null);
});

// ==========================================
// ENROLL IN COURSE
// POST /api/enrollments/:courseId
// ==========================================
export const enrollInCourse = asyncHandler(async (req, res) => {
  const courseId = req.params.courseId;

  // Check if already enrolled
  const existing = await Enrollment.findOne({ student: req.user._id, course: courseId });
  if (existing) {
    return res.status(409).json({ message: 'Already enrolled in this course' });
  }

  const enrollment = await Enrollment.create({
    student: req.user._id,
    course: courseId
  });

  // Increment enrollment count
  await Course.findByIdAndUpdate(courseId, { $inc: { enrollmentCount: 1 } });

  res.status(201).json(enrollment);
});

// ==========================================
// GET MY ENROLLMENTS
// GET /api/enrollments/my
// ==========================================
export const getMyEnrollments = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({ student: req.user._id })
    .populate({
      path: 'course',
      select: 'title slug thumbnailUrl totalLectures totalDuration instructor category',
      populate: { path: 'instructor', select: 'name avatar' }
    })
    .sort({ enrolledAt: -1 });

  res.json(enrollments);
});

// ==========================================
// CHECK ENROLLMENT
// GET /api/enrollments/check/:courseId
// ==========================================
export const checkEnrollment = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: req.params.courseId
  });

  res.json({ enrolled: !!enrollment });
});

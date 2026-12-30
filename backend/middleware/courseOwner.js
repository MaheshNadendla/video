import mongoose from 'mongoose';
import Course from '../models/Course.js';
import asyncHandler from '../utils/asyncHandler.js';

// ==========================================
// COURSE OWNER CHECK — Only the course's own teacher, or an admin, may continue
// Must be used AFTER the protect middleware, on routes with :courseId
// ==========================================
export const requireCourseOwner = asyncHandler(async (req, res, next) => {
  const { courseId } = req.params;
  const course = mongoose.isValidObjectId(courseId) ? await Course.findById(courseId).select('instructor') : null;

  if (!course) {
    return res.status(404).json({ message: 'Course not found' });
  }

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'You can only change your own courses' });
  }

  next();
});

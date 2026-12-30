import express from 'express';
import { saveProgress, getCourseProgress, getResumeData, enrollInCourse, getMyEnrollments, checkEnrollment } from '../controllers/progressController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes require authentication

// Progress
router.post('/progress', protect, saveProgress);
router.get('/progress/:courseId', protect, getCourseProgress);
router.get('/progress/resume/:courseId', protect, getResumeData);

// Enrollments
router.post('/enrollments/:courseId', protect, enrollInCourse);
router.get('/enrollments/my', protect, getMyEnrollments);
router.get('/enrollments/check/:courseId', protect, checkEnrollment);

export default router;

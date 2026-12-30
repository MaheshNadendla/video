import express from 'express';
import { getAllCourses, getCourse, createCourse, updateCourse, deleteCourse, publishCourse, getMyCourses } from '../controllers/courseController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

// Public routes
router.get('/', getAllCourses);
router.get('/my', protect, authorize('teacher', 'admin'), getMyCourses);
router.get('/:id', getCourse);

// Teacher/Admin routes
router.post('/', protect, authorize('teacher', 'admin'), createCourse);
router.put('/:id', protect, authorize('teacher', 'admin'), updateCourse);
router.delete('/:id', protect, authorize('teacher', 'admin'), deleteCourse);
router.post('/:id/publish', protect, authorize('teacher', 'admin'), publishCourse);

export default router;
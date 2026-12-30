import express from 'express';
import { getLectures, getLecture, createLecture, updateLecture, deleteLecture, reorderLectures, uploadVideo, getProcessingStatus } from '../controllers/lectureController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleCheck.js';
import { requireCourseOwner } from '../middleware/courseOwner.js';
import { uploadVideo as uploadMiddleware } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';

const router = express.Router({ mergeParams: true }); // mergeParams to access :courseId

// Protected routes (all require auth)
router.get('/', protect, getLectures);
router.get('/:id', protect, getLecture);
router.get('/:id/status', protect, getProcessingStatus);

// Only the teacher who owns the course, or an admin
router.post('/', protect, authorize('teacher', 'admin'), requireCourseOwner, createLecture);
router.put('/reorder', protect, authorize('teacher', 'admin'), requireCourseOwner, reorderLectures);
router.put('/:id', protect, authorize('teacher', 'admin'), requireCourseOwner, updateLecture);
router.delete('/:id', protect, authorize('teacher', 'admin'), requireCourseOwner, deleteLecture);

// Video upload — rate limited. Ownership is checked before the file is saved
router.post('/:id/upload', protect, authorize('teacher', 'admin'), requireCourseOwner, uploadLimiter, uploadMiddleware, uploadVideo);

export default router;

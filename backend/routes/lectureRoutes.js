import express from 'express';
import { getLectures, getLecture, createLecture, updateLecture, deleteLecture, reorderLectures, uploadVideo, getProcessingStatus } from '../controllers/lectureController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleCheck.js';
import { uploadVideo as uploadMiddleware } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';

const router = express.Router({ mergeParams: true }); // mergeParams to access :courseId

// Protected routes (all require auth)
router.get('/', protect, getLectures);
router.get('/:id', protect, getLecture);
router.get('/:id/status', protect, getProcessingStatus);

// Teacher/Admin only
router.post('/', protect, authorize('teacher', 'admin'), createLecture);
router.put('/reorder', protect, authorize('teacher', 'admin'), reorderLectures);
router.put('/:id', protect, authorize('teacher', 'admin'), updateLecture);
router.delete('/:id', protect, authorize('teacher', 'admin'), deleteLecture);

// Video upload — teacher only, rate limited
router.post('/:id/upload', protect, authorize('teacher', 'admin'), uploadLimiter, uploadMiddleware, uploadVideo);

export default router;

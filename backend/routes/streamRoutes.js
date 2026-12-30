import express from 'express';
import { streamFromDrive } from '../controllers/streamController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Stream file from Google Drive — protected with JWT (supports query token for <video> src)
router.get('/:fileId', protect, streamFromDrive);

export default router;

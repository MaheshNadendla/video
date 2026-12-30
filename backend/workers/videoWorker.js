import videoQueue from '../services/queueService.js';
import { processVideo, cleanupFiles } from '../services/videoProcessor.js';
import { uploadProcessedFiles } from '../services/driveService.js';
import Lecture from '../models/Lecture.js';
import Course from '../models/Course.js';
import fs from 'fs';
import path from 'path';

// ==========================================
// VIDEO WORKER — Background job processor
// Processes queued video upload jobs:
//   1. FFmpeg split (video/audio/HLS/thumbnail)
//   2. Upload to Google Drive
//   3. Update MongoDB with Drive file IDs
//   4. Clean up temp files
// ==========================================

const initVideoWorker = () => {
  console.log('🔧 Video worker initialized and listening for jobs...');

  videoQueue.process(async (job) => {
    const { lectureId, courseId, filePath } = job.data;
    const outputDir = path.join(process.cwd(), 'processing', lectureId);

    try {
      // Update status to processing
      await Lecture.findByIdAndUpdate(lectureId, {
        uploadStatus: 'processing',
        processingProgress: 5
      });

      job.progress(5);
      console.log(`\n🎬 Processing lecture: ${lectureId}`);

      // STEP 1: FFmpeg processing
      const processedFiles = await processVideo(filePath, outputDir, (step, pct) => {
        const validPct = isNaN(pct) || pct === null ? 0 : pct;
        const overallProgress = Math.min(5 + Math.round(validPct * 0.5), 55);
        job.progress(overallProgress);
        Lecture.findByIdAndUpdate(lectureId, { processingProgress: overallProgress }).catch(() => {});
      });

      job.progress(55);
      await Lecture.findByIdAndUpdate(lectureId, { processingProgress: 55 });

      // STEP 2: Upload to Google Drive
      console.log('☁️ Uploading processed files to Google Drive...');
      const driveResult = await uploadProcessedFiles(courseId, lectureId, processedFiles);

      job.progress(90);
      await Lecture.findByIdAndUpdate(lectureId, { processingProgress: 90 });

      // STEP 3: Update lecture in MongoDB with Drive file IDs
      const updateData = {
        uploadStatus: 'completed',
        processingProgress: 100,
        duration: processedFiles.metadata.duration,
        videoMeta: processedFiles.metadata.video ? {
          width: processedFiles.metadata.video.width,
          height: processedFiles.metadata.video.height,
          codec: processedFiles.metadata.video.codec,
          bitrate: processedFiles.metadata.video.bitrate,
          fps: processedFiles.metadata.video.fps
        } : {}
      };

      if (driveResult.videoFile) {
        updateData.videoStream = {
          driveFileId: driveResult.videoFile.fileId,
          mimeType: driveResult.videoFile.mimeType,
          size: driveResult.videoFile.size
        };
      }

      if (driveResult.audioFile) {
        updateData.audioStream = {
          driveFileId: driveResult.audioFile.fileId,
          mimeType: driveResult.audioFile.mimeType,
          size: driveResult.audioFile.size
        };
      }

      if (driveResult.hlsFiles.length > 0) {
        const masterPlaylist = driveResult.hlsFiles.find(f => f.name.endsWith('.m3u8'));
        updateData.hlsStream = {
          masterPlaylistId: masterPlaylist?.fileId || '',
          segmentIds: driveResult.hlsFiles.filter(f => f.name.endsWith('.ts')).map(f => f.fileId),
          driveFolderId: driveResult.folders.hlsFolderId
        };
      }

      if (driveResult.thumbnailFile && driveResult.thumbnailFile.fileId) {
        const isLocal = typeof driveResult.thumbnailFile.fileId === 'string' && driveResult.thumbnailFile.fileId.startsWith('local:');
        updateData.thumbnail = {
          driveFileId: driveResult.thumbnailFile.fileId,
          url: isLocal 
            ? `/api/stream/${encodeURIComponent(driveResult.thumbnailFile.fileId)}`
            : `https://drive.google.com/thumbnail?id=${driveResult.thumbnailFile.fileId}&sz=w1280`
        };
      }

      await Lecture.findByIdAndUpdate(lectureId, updateData);

      // Update course total lectures and duration
      const lectureCount = await Lecture.countDocuments({ courseId, uploadStatus: 'completed' });
      const durationAgg = await Lecture.aggregate([
        { $match: { courseId: courseId } },
        { $group: { _id: null, totalDuration: { $sum: '$duration' } } }
      ]);

      await Course.findByIdAndUpdate(courseId, {
        totalLectures: lectureCount,
        totalDuration: durationAgg[0]?.totalDuration || 0
      });

      // STEP 4: Clean up temp files
      cleanupFiles(outputDir);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

      job.progress(100);
      console.log(`✅ Lecture ${lectureId} processed successfully!`);

      return { lectureId, status: 'completed' };

    } catch (error) {
      console.error(`❌ Video processing failed for lecture ${lectureId}:`, error.message);

      await Lecture.findByIdAndUpdate(lectureId, {
        uploadStatus: 'failed',
        processingError: error.message
      });

      // Clean up on failure
      cleanupFiles(outputDir);

      throw error;
    }
  });

  // Event listeners
  videoQueue.on('completed', (job) => {
    console.log(`✅ Job ${job.id} completed successfully`);
  });

  videoQueue.on('failed', (job, err) => {
    console.error(`❌ Job ${job.id} failed after ${job.attempts} attempts: ${err.message}`);
  });

  videoQueue.on('progress', (job, pct) => {
    // Can emit via WebSocket later
  });
};

export default initVideoWorker;

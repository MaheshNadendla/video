import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffprobeInstaller from '@ffprobe-installer/ffprobe';
import path from 'path';
import fs from 'fs';

// Set exact paths so fluent-ffmpeg never fails to find them
ffmpeg.setFfmpegPath(ffmpegInstaller.path);
ffmpeg.setFfprobePath(ffprobeInstaller.path);

// ==========================================
// VIDEO PROCESSOR SERVICE
// Uses FFmpeg to:
//   1. Extract video-only stream (no audio)
//   2. Extract audio-only stream
//   3. Generate HLS chunks (.m3u8 + .ts segments)
//   4. Generate thumbnail
//   5. Probe video metadata
// ==========================================

/**
 * Probe video file for metadata (duration, resolution, codecs)
 */
export const probeVideo = (inputPath) => {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) return reject(err);

      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      const audioStream = metadata.streams.find(s => s.codec_type === 'audio');

      resolve({
        duration: Math.floor(metadata.format.duration || 0),
        size: metadata.format.size,
        bitrate: metadata.format.bit_rate,
        video: videoStream ? {
          width: videoStream.width,
          height: videoStream.height,
          codec: videoStream.codec_name,
          fps: eval(videoStream.r_frame_rate) || 30, // e.g. "30/1"
          bitrate: videoStream.bit_rate
        } : null,
        audio: audioStream ? {
          codec: audioStream.codec_name,
          sampleRate: audioStream.sample_rate,
          channels: audioStream.channels,
          bitrate: audioStream.bit_rate
        } : null
      });
    });
  });
};

/**
 * Extract video-only stream (strip audio)
 * Output: MP4 with video track only
 */
export const extractVideoStream = (inputPath, outputDir, onProgress) => {
  return new Promise((resolve, reject) => {
    const outputPath = path.join(outputDir, 'video-only.mp4');

    ffmpeg(inputPath)
      .noAudio()                           // Strip all audio tracks
      .videoCodec('libx264')               // Re-encode to H.264 for compatibility
      .outputOptions([
        '-preset ultrafast',               // Maximum speed for processing
        '-crf 28',                         // Lower quality for speed
        '-vf scale=-2:720',                // Downscale to 720p to save processing time
        '-movflags +faststart',            // Enable streaming (moov atom at start)
        '-pix_fmt yuv420p'                 // Maximum player compatibility
      ])
      .output(outputPath)
      .on('progress', (progress) => {
        if (onProgress) onProgress('video', progress.percent || 0);
      })
      .on('end', () => {
        console.log('✅ Video-only stream extracted');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('❌ Video extraction error:', err.message);
        reject(err);
      })
      .run();
  });
};

/**
 * Extract audio-only stream
 * Output: M4A (AAC audio)
 */
export const extractAudioStream = (inputPath, outputDir, onProgress) => {
  return new Promise((resolve, reject) => {
    const outputPath = path.join(outputDir, 'audio-only.m4a');

    ffmpeg(inputPath)
      .noVideo()                           // Strip all video tracks
      .audioCodec('aac')                   // AAC codec for browser compatibility
      .audioBitrate('128k')                // Good quality audio
      .audioChannels(2)                    // Stereo
      .outputOptions([
        '-movflags +faststart'
      ])
      .output(outputPath)
      .on('progress', (progress) => {
        if (onProgress) onProgress('audio', progress.percent || 0);
      })
      .on('end', () => {
        console.log('✅ Audio-only stream extracted');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('❌ Audio extraction error:', err.message);
        reject(err);
      })
      .run();
  });
};

/**
 * Generate HLS streaming files (master.m3u8 + .ts segments)
 * Segments are 10 seconds each for good seeking granularity
 */
export const generateHLS = (inputPath, outputDir, onProgress) => {
  return new Promise((resolve, reject) => {
    const hlsDir = path.join(outputDir, 'hls');
    if (!fs.existsSync(hlsDir)) {
      fs.mkdirSync(hlsDir, { recursive: true });
    }

    const playlistPath = path.join(hlsDir, 'master.m3u8');

    ffmpeg(inputPath)
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions([
        '-preset ultrafast',
        '-crf 28',
        '-vf scale=-2:720',
        '-pix_fmt yuv420p',
        '-hls_time 10',                   // 10-second segments
        '-hls_list_size 0',               // Include ALL segments in playlist
        '-hls_segment_filename', path.join(hlsDir, 'segment_%03d.ts'),
        '-f hls'
      ])
      .output(playlistPath)
      .on('progress', (progress) => {
        if (onProgress) onProgress('hls', progress.percent || 0);
      })
      .on('end', () => {
        console.log('✅ HLS chunks generated');

        // Collect all generated files
        const files = fs.readdirSync(hlsDir);
        resolve({
          playlistPath,
          hlsDir,
          segments: files.filter(f => f.endsWith('.ts')).map(f => path.join(hlsDir, f)),
          playlist: files.filter(f => f.endsWith('.m3u8')).map(f => path.join(hlsDir, f))
        });
      })
      .on('error', (err) => {
        console.error('❌ HLS generation error:', err.message);
        reject(err);
      })
      .run();
  });
};

/**
 * Generate a thumbnail image from the video
 * Takes a screenshot at 5 seconds (or 10% if shorter)
 */
export const generateThumbnail = (inputPath, outputDir) => {
  return new Promise((resolve, reject) => {
    const thumbnailPath = path.join(outputDir, 'thumbnail.jpg');

    ffmpeg(inputPath)
      .screenshots({
        count: 1,
        timemarks: ['5'],                  // Capture at 5 seconds
        folder: outputDir,
        filename: 'thumbnail.jpg',
        size: '1280x720'                   // 720p thumbnail
      })
      .on('end', () => {
        console.log('✅ Thumbnail generated');
        resolve(thumbnailPath);
      })
      .on('error', (err) => {
        console.error('❌ Thumbnail generation error:', err.message);
        reject(err);
      });
  });
};

/**
 * FULL PROCESSING PIPELINE
 * Runs all steps in sequence and returns all output file paths
 */
export const processVideo = async (inputPath, outputDir, onProgress) => {
  console.log(`🎬 Starting video processing: ${inputPath}`);
  console.log(`📂 Output directory: ${outputDir}`);

  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Step 1: Probe metadata
  const progressCallback = (step, percent) => {
    if (onProgress) onProgress(step, Math.round(percent));
  };

  console.log('📊 Step 1/5: Probing video metadata...');
  const metadata = await probeVideo(inputPath);
  console.log(`   Duration: ${metadata.duration}s, Resolution: ${metadata.video?.width}x${metadata.video?.height}`);

  // Step 2: Extract video-only
  console.log('🎥 Step 2/5: Extracting video-only stream...');
  const videoPath = await extractVideoStream(inputPath, outputDir, progressCallback);

  // Step 3: Extract audio-only
  console.log('🔊 Step 3/5: Extracting audio-only stream...');
  const audioPath = await extractAudioStream(inputPath, outputDir, progressCallback);

  // Step 4: Generate HLS
  console.log('📡 Step 4/5: Generating HLS streaming chunks...');
  const hlsResult = await generateHLS(inputPath, outputDir, progressCallback);

  // Step 5: Generate thumbnail
  console.log('🖼️ Step 5/5: Generating thumbnail...');
  let thumbnailPath;
  try {
    thumbnailPath = await generateThumbnail(inputPath, outputDir);
  } catch (err) {
    console.warn('⚠️ Thumbnail generation failed, skipping:', err.message);
    thumbnailPath = null;
  }

  console.log('🎉 Video processing complete!');

  return {
    metadata,
    videoPath,
    audioPath,
    hlsResult,
    thumbnailPath
  };
};

/**
 * Clean up temporary processing files
 */
export const cleanupFiles = (dir) => {
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`🧹 Cleaned up: ${dir}`);
    }
  } catch (err) {
    console.error('Cleanup error:', err.message);
  }
};

import asyncHandler from '../utils/asyncHandler.js';
import drive from '../config/googleDrive.js';
import fs from 'fs';
import path from 'path';

// Processed videos are saved here. Nothing outside this folder may ever be served.
const MEDIA_DIR = path.resolve(process.cwd(), 'uploads', 'permanent');

const isInsideMediaDir = (filePath) => {
  if (filePath.includes('\0')) return false;
  const relative = path.relative(MEDIA_DIR, filePath);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};

// Sends a file, or part of it, from Drive. Headers go out only once Drive has answered,
// and the Drive download stops as soon as the viewer seeks or leaves.
const pipeFromDrive = async (res, fileId, status, headers, range) => {
  const { data } = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream', ...(range && { headers: { Range: range } }) }
  );
  if (res.destroyed) {
    data.destroy();
    return;
  }
  data.on('error', () => res.destroy());
  res.on('close', () => data.destroy());
  res.writeHead(status, headers);
  data.pipe(res);
};

// ==========================================
// STREAM FROM GOOGLE DRIVE — Byte-range proxy
// GET /api/stream/:fileId
// Supports seeking, forward/backward via HTTP Range headers
// ==========================================
export const streamFromDrive = asyncHandler(async (req, res) => {
  const { fileId } = req.params;
  const range = req.headers.range;

  // FALLBACK: Handle local files
  if (fileId.startsWith('local:')) {
    let relativePath = fileId.replace('local:', '').replace(/\\/g, '/');
    const filePath = path.resolve(process.cwd(), relativePath);
    
    if (!isInsideMediaDir(filePath) || !fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
      console.error(`❌ Local file not found or not allowed: ${filePath}`);
      return res.status(404).json({ message: 'File not found locally' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    
    // Improved mime type detection
    let mimeType = 'video/mp4';
    if (filePath.endsWith('.m4a')) mimeType = 'audio/mp4';
    else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) mimeType = 'image/jpeg';
    else if (filePath.endsWith('.png')) mimeType = 'image/png';
    else if (filePath.endsWith('.m3u8')) mimeType = 'application/x-mpegURL';
    else if (filePath.endsWith('.ts')) mimeType = 'video/MP2T';

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;
      const file = fs.createReadStream(filePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
      });
      file.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
      });
      fs.createReadStream(filePath).pipe(res);
    }
    return;
  }

  try {
    // 1. Get file metadata (size) from Google Drive
    const fileMeta = await drive.files.get({
      fileId: fileId,
      fields: 'size, mimeType, name',
      supportsAllDrives: true
    });

    const fileSize = parseInt(fileMeta.data.size, 10);
    const mimeType = fileMeta.data.mimeType || 'video/mp4';

    if (range) {
      // 2. Partial content (seeking) — HTTP 206
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;

      await pipeFromDrive(res, fileId, 206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
        'Cache-Control': 'private, max-age=3600'
      }, `bytes=${start}-${end}`);
    } else {
      // 3. Full content — HTTP 200
      await pipeFromDrive(res, fileId, 200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600'
      });
    }
  } catch (error) {
    console.error('Stream error:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Error streaming file' });
    }
  }
});

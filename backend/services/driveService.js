import drive from '../config/googleDrive.js';
import fs from 'fs';
import path from 'path';

// ==========================================
// GOOGLE DRIVE SERVICE
// Handles folder creation, file uploads, permissions, and streaming
// ==========================================

const ROOT_FOLDER_NAME = 'Courses';

// Helper: get MIME type from file extension
function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.m3u8': 'application/x-mpegURL',
    '.ts': 'video/MP2T', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.png': 'image/png', '.webp': 'image/webp'
  };
  return map[ext] || 'application/octet-stream';
}

export const findOrCreateFolder = async (folderName, parentId = null) => {
  const baseParent = parentId || process.env.DRIVE_FOLDER_ID;
  
  console.log(`🔍 Searching for folder "${folderName}" under parent "${baseParent || 'ROOT'}"...`);
  
  let query = `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  if (baseParent) {
    query += ` and '${baseParent}' in parents`;
  } else {
    // If no parent provided and no env var, we are forced to use root (which will fail quota)
    console.warn('⚠️ No parent folder specified. Attempting to use Drive Root...');
  }

  const response = await drive.files.list({ 
    q: query, 
    fields: 'files(id, name, parents)', 
    spaces: 'drive',
    supportsAllDrives: true,
    includeItemsFromAllDrives: true
  });

  if (response.data.files.length > 0) {
    const folderId = response.data.files[0].id;
    console.log(`✅ Found existing folder: ${folderName} (${folderId})`);
    return folderId;
  }

  console.log(`➕ Folder "${folderName}" not found. Creating new folder...`);
  const fileMetadata = { name: folderName, mimeType: 'application/vnd.google-apps.folder' };
  if (baseParent) fileMetadata.parents = [baseParent];

  try {
    const folder = await drive.files.create({ 
      requestBody: fileMetadata, 
      fields: 'id',
      supportsAllDrives: true
    });
    console.log(`📁 Created Drive folder: ${folderName} (${folder.data.id})`);
    return folder.data.id;
  } catch (err) {
    console.error(`❌ Failed to create folder "${folderName}":`, err.message);
    throw err;
  }
};

/**
 * Ensure full folder structure: Courses/{courseId}/{lectureId}/video|audio|hls|thumbnails
 */
export const ensureFolderStructure = async (courseId, lectureId) => {
  const rootFolderId = await findOrCreateFolder(ROOT_FOLDER_NAME);
  const courseFolderId = await findOrCreateFolder(courseId.toString(), rootFolderId);
  const lectureFolderId = await findOrCreateFolder(lectureId.toString(), courseFolderId);

  const [videoFolderId, audioFolderId, hlsFolderId, thumbFolderId] = await Promise.all([
    findOrCreateFolder('video', lectureFolderId),
    findOrCreateFolder('audio', lectureFolderId),
    findOrCreateFolder('hls', lectureFolderId),
    findOrCreateFolder('thumbnails', lectureFolderId)
  ]);

  return { rootFolderId, courseFolderId, lectureFolderId, videoFolderId, audioFolderId, hlsFolderId, thumbFolderId };
};

/**
 * Upload a single file to Google Drive and set public read permission
 */
export const uploadFile = async (filePath, folderId, customName = null) => {
  const fileName = customName || path.basename(filePath);
  const mimeType = getMimeType(filePath);

  console.log(`  📤 Uploading "${fileName}" to folder ${folderId}...`);
  const response = await drive.files.create({
    requestBody: { name: fileName, parents: [folderId] },
    media: { mimeType, body: fs.createReadStream(filePath) },
    fields: 'id, name, size, mimeType, webViewLink, webContentLink',
    supportsAllDrives: true
  });

  const fileId = response.data.id;

  // Make file publicly readable for streaming
  await drive.permissions.create({
    fileId,
    requestBody: { role: 'reader', type: 'anyone' },
    supportsAllDrives: true
  });

  console.log(`☁️ Uploaded to Drive: ${fileName} (${fileId})`);
  return {
    fileId, name: response.data.name,
    size: parseInt(response.data.size || '0'),
    mimeType: response.data.mimeType,
    webViewLink: response.data.webViewLink,
    webContentLink: response.data.webContentLink
  };
};

/**
 * Upload all HLS segment files from a directory
 */
export const uploadHLSFiles = async (hlsDir, hlsFolderId) => {
  const files = fs.readdirSync(hlsDir);
  const results = [];

  for (const file of files) {
    const filePath = path.join(hlsDir, file);
    if (fs.statSync(filePath).isFile()) {
      results.push(await uploadFile(filePath, hlsFolderId, file));
    }
  }

  console.log(`☁️ Uploaded ${results.length} HLS files to Drive`);
  return results;
};

/**
 * Fallback: Save files locally if Google Drive upload fails
 */
const saveFilesLocally = async (courseId, lectureId, processedFiles) => {
  console.log('📂 [HYBRID MODE] Saving files locally for lecture:', lectureId);
  
  const permDir = path.join(process.cwd(), 'uploads', 'permanent', lectureId.toString());
  if (!fs.existsSync(permDir)) fs.mkdirSync(permDir, { recursive: true });

  const result = { 
    videoFile: null, 
    audioFile: null, 
    hlsFiles: [], 
    thumbnailFile: null, 
    folders: { hlsFolderId: 'local:' + path.join(permDir, 'hls') },
    isLocal: true
  };

  const copyLocal = (src, name) => {
    if (!src || !fs.existsSync(src)) return null;
    const dest = path.join(permDir, name);
    fs.copyFileSync(src, dest);
    const relativePath = `uploads/permanent/${lectureId.toString()}/${name}`;
    return 'local:' + relativePath;
  };

  if (processedFiles.videoPath) {
    const localPath = copyLocal(processedFiles.videoPath, 'video-only.mp4');
    result.videoFile = { fileId: localPath, size: fs.statSync(processedFiles.videoPath).size, mimeType: 'video/mp4' };
  }

  if (processedFiles.audioPath) {
    const localPath = copyLocal(processedFiles.audioPath, 'audio-only.m4a');
    result.audioFile = { fileId: localPath, size: fs.statSync(processedFiles.audioPath).size, mimeType: 'audio/mp4' };
  }

  if (processedFiles.thumbnailPath) {
    const localPath = copyLocal(processedFiles.thumbnailPath, 'thumbnail.jpg');
    if (localPath) result.thumbnailFile = { fileId: localPath };
  }

  if (processedFiles.hlsResult?.hlsDir) {
    const hlsDest = path.join(permDir, 'hls');
    if (!fs.existsSync(hlsDest)) fs.mkdirSync(hlsDest, { recursive: true });
    
    const files = fs.readdirSync(processedFiles.hlsResult.hlsDir);
    for (const file of files) {
      fs.copyFileSync(path.join(processedFiles.hlsResult.hlsDir, file), path.join(hlsDest, file));
      const relSegPath = `uploads/permanent/${lectureId.toString()}/hls/${file}`;
      result.hlsFiles.push({ fileId: 'local:' + relSegPath, name: file });
    }
  }

  return result;
};

/**
 * Upload all processed video files to Google Drive (main orchestrator)
 */
export const uploadProcessedFiles = async (courseId, lectureId, processedFiles) => {
  try {
    console.log('☁️ Starting upload of processed files to Google Drive...');
    const folders = await ensureFolderStructure(courseId, lectureId);

    const result = { videoFile: null, audioFile: null, hlsFiles: [], thumbnailFile: null, folders };

    if (processedFiles.videoPath) {
      console.log('  📤 Uploading video stream...');
      result.videoFile = await uploadFile(processedFiles.videoPath, folders.videoFolderId, 'video-only.mp4');
    }
    if (processedFiles.audioPath) {
      console.log('  📤 Uploading audio stream...');
      result.audioFile = await uploadFile(processedFiles.audioPath, folders.audioFolderId, 'audio-only.m4a');
    }
    if (processedFiles.hlsResult?.hlsDir) {
      console.log('  📤 Uploading HLS segments...');
      result.hlsFiles = await uploadHLSFiles(processedFiles.hlsResult.hlsDir, folders.hlsFolderId);
    }
    if (processedFiles.thumbnailPath) {
      console.log('  📤 Uploading thumbnail...');
      result.thumbnailFile = await uploadFile(processedFiles.thumbnailPath, folders.thumbFolderId, 'thumbnail.jpg');
    }

    console.log('✅ All files uploaded to Google Drive!');
    return result;
  } catch (error) {
    console.error('⚠️ Google Drive Failed:', error.message);
    // Automatic fallback to local storage on ANY drive error
    return await saveFilesLocally(courseId, lectureId, processedFiles);
  }
};

/**
 * Delete a file from Google Drive
 */
export const deleteFile = async (fileId) => {
  try {
    await drive.files.delete({ fileId, supportsAllDrives: true });
    console.log(`🗑️ Deleted Drive file: ${fileId}`);
  } catch (error) {
    console.error(`Error deleting file ${fileId}:`, error.message);
  }
};

/**
 * Get file stream from Google Drive (for streaming proxy)
 */
export const getFileStream = async (fileId, range = null) => {
  const config = { responseType: 'stream' };
  if (range) config.headers = { Range: range };
  return drive.files.get({ fileId, alt: 'media', supportsAllDrives: true }, config);
};

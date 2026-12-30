# Udemy-Like Course Platform (Coders LMS)

A full-stack, production-ready Learning Management System built with the MERN stack, FFmpeg, and Google Drive for highly optimized, adaptive video streaming.

## Features

- **HLS Adaptive Streaming**: Uses FFmpeg to split video and audio, then generates `.m3u8` playlists and `.ts` segments for adaptive bitrate streaming.
- **Google Drive Storage Integration**: Bypasses costly cloud storage (like AWS S3) by utilizing Google Drive API to store all processed video chunks, audio files, and thumbnails.
- **Background Video Processing**: Videos are processed asynchronously using an in-memory queue (ready to swap for Redis) to ensure the server remains responsive during heavy FFmpeg workloads.
- **Role-based Authentication**: JWT Access + Refresh token system. Users can register as Students or Teachers, or use Google OAuth.
- **Teacher Dashboard**: Teachers can manage courses, drag-and-drop lecture ordering, upload videos (with real-time processing status), and track student enrollment.
- **Student Dashboard**: Students can browse courses, enroll, and track their watch progress per lecture (videos automatically resume where left off).
- **Premium UI**: Built with React, Tailwind CSS v4, and Redux Toolkit. Features a dark-mode glassmorphism design system.

## Setup Instructions

### Prerequisites
- Node.js (v18+)
- MongoDB
- FFmpeg (Installed and added to your system PATH)
- Google Cloud Console Service Account (with Drive API enabled and a `google-credentials.json` key)

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Ensure your `google-credentials.json` file is present in the `backend/` folder.
4. Set up your `.env` variables (MongoDB URI, JWT secrets, Google Client ID).
5. Start the backend server:
   ```bash
   npm run dev
   ```

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your `.env` variables (`VITE_BACKEND_URL` and `VITE_GOOGLE_CLIENT_ID`).
4. Start the frontend development server:
   ```bash
   npm run dev
   ```

## Architecture

1. **Upload**: Teacher uploads a video (up to 2GB) via Multer.
2. **Queue**: The video is added to the background processing queue.
3. **FFmpeg**: The worker splits the video into a video-only stream, an audio-only stream, generates HLS chunks, and extracts a thumbnail.
4. **Google Drive**: All processed files are uploaded to Google Drive in an organized folder structure with public read permissions.
5. **Database**: The Drive File IDs are saved to MongoDB.
6. **Streaming**: The frontend `VideoPlayer` (using `hls.js`) requests the stream from the backend proxy, which pipes the data directly from Google Drive with full byte-range (seeking) support.

import { google } from 'googleapis';
import path from 'path';

// ==========================================
// GOOGLE DRIVE API CLIENT — Read + Write access
// Uses service account for server-to-server auth
// ==========================================

const auth = new google.auth.GoogleAuth({
  keyFile: path.join(process.cwd(), 'google-credentials.json'),
  scopes: [
    'https://www.googleapis.com/auth/drive.file',    // Read+Write files created by app
    'https://www.googleapis.com/auth/drive'           // Full Drive access (for shared folders)
  ]
});

const drive = google.drive({ version: 'v3', auth });

export { drive, auth };
export default drive;

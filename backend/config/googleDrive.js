import { google } from 'googleapis';
import path from 'path';

// ==========================================
// GOOGLE DRIVE API CLIENT — Read + Write access
// Uses service account for server-to-server auth
// ==========================================

// On a hosting service the key comes from GOOGLE_SERVICE_JSON. Locally it's read from the file.
const credentials = process.env.GOOGLE_SERVICE_JSON
  ? { credentials: JSON.parse(process.env.GOOGLE_SERVICE_JSON) }
  : { keyFile: path.join(process.cwd(), 'google-credentials.json') };

const auth = new google.auth.GoogleAuth({
  ...credentials,
  scopes: [
    'https://www.googleapis.com/auth/drive.file',    // Read+Write files created by app
    'https://www.googleapis.com/auth/drive'           // Full Drive access (for shared folders)
  ]
});

const drive = google.drive({ version: 'v3', auth });

export { drive, auth };
export default drive;

// Firebase web config is public by design; access is enforced by firestore.rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyBhnClISNJk1F_h-EZaBe8iMQcDPlA4Prk',
  authDomain: 'ideal-prime-automotive.firebaseapp.com',
  projectId: 'ideal-prime-automotive',
  appId: '1:87918520309:web:5b34f777f0d2289f4262bc',
};
// Apps Script web app that stores photos in Google Drive (apps-script/Code.gs).
export const PHOTO_API = 'https://script.google.com/macros/s/AKfycbzL-q2k9X7-AhE5pzVQYbMVq9-hK5xwOQX9X5puDcxH-UqBZTKuTh8fLXMBR8qAaoyQ/exec';
// Local test mode: `npm run dev` serves the site on this port with emulators and a stand-in for Drive.
export const TEST = location.hostname === 'localhost' && location.port === '5055';

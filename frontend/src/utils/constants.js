export const SUPPORTED_FORMATS = {
  image: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'],
  video: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'],
  audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm']
};

export const ALL_SUPPORTED_FORMATS = [...SUPPORTED_FORMATS.image, ...SUPPORTED_FORMATS.video, ...SUPPORTED_FORMATS.audio];

// Generic files (documents, fonts, code, archives...) are uploaded to Uploadcare via the backend.
export const MAX_GENERIC_FILE_MB = 25;
export const BLOCKED_FILE_EXTENSIONS = [
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'dll', 'vbs', 'vbe', 'wsf', 'wsh',
  'ps1', 'reg', 'lnk', 'cpl', 'hta', 'jar', 'apk', 'app', 'dmg', 'deb', 'rpm', 'sh',
];

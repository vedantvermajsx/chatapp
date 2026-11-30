import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

export const BLOCKED_FILE_EXTENSIONS = new Set([
  'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'dll', 'vbs', 'vbe', 'wsf', 'wsh',
  'ps1', 'reg', 'lnk', 'cpl', 'hta', 'jar', 'dmg', 'deb', 'rpm', 'sh',
]);

export const MAX_FILE_BYTES =
  (parseInt(process.env.UPLOADCARE_MAX_FILE_MB, 10) || 25) * 1024 * 1024;

export function isUploadcareUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    const h = u.hostname.toLowerCase();
    return h === 'ucarecdn.com' || h.endsWith('.ucarecdn.com') || h === 'ucarecd.net' || h.endsWith('.ucarecd.net');
  } catch {
    return false;
  }
}

export function cleanFileName(name = 'file') {
  const base = path.basename(String(name)).replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').trim();
  return (base || 'file').slice(0, 120);
}

export function getExtension(name = '') {
  return path.extname(name).slice(1).toLowerCase();
}

const SIGNATURE_TTL_SECONDS = 30 * 60;

export function createUploadSignature() {
  const publicKey = process.env.UPLOADCARE_PUBLIC_KEY;
  const secretKey = process.env.UPLOADCARE_SECRET_KEY;
  if (!publicKey || !secretKey) throw new Error('Uploadcare keys are not configured');

  const expire = Math.floor(Date.now() / 1000) + SIGNATURE_TTL_SECONDS;
  const signature = crypto.createHmac('sha256', secretKey).update(String(expire)).digest('hex');
  return {
    pub_key: publicKey,
    signature,
    expire,
    cdn_base: (process.env.UPLOADCARE_CDN_BASE || 'https://ucarecdn.com').replace(/\/+$/, ''),
  };
}

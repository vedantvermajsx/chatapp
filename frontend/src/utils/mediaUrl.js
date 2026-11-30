const DEFAULT_ALLOWED_HOSTS = [
  'res.cloudinary.com',
  'media.klipy.com',
  'media1.klipy.com',
  'media2.klipy.com',
  'media3.klipy.com',
];

const configuredHosts = (import.meta.env.VITE_MEDIA_ALLOWED_HOSTS || '')
  .split(',')
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

const ALLOWED_HOSTS = new Set([...DEFAULT_ALLOWED_HOSTS, ...configuredHosts]);
// Uploadcare CDN (incl. per-project subdomains) for document / font / file attachments.
const ALLOWED_HOST_SUFFIXES = ['.ucarecdn.com', '.ucarecd.net'];

/**
 * Media URLs arrive from other users, so only https URLs on known CDN hosts
 * may be fetched or rendered. Local blob URLs are accepted only for pending
 * uploads created by this client.
 */
export function isSafeMediaUrl(url, { allowBlob = false } = {}) {
  if (typeof url !== 'string' || !url) return false;

  if (allowBlob && url.startsWith('blob:')) {
    try {
      return new URL(url).protocol === 'blob:';
    } catch {
      return false;
    }
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOSTS.has(host) || host === 'ucarecdn.com' || host === 'ucarecd.net'
      || ALLOWED_HOST_SUFFIXES.some((s) => host.endsWith(s));
  } catch {
    return false;
  }
}

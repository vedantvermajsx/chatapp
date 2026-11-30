import xss from 'xss';
import { isUploadcareUrl, cleanFileName } from './uploadcare.utils.js';

export function sanitizeMedia(media) {
  if (!media || typeof media !== 'object') return null;
  if (media.type !== 'file') return media;
  if (!isUploadcareUrl(media.url)) return null;
  const size = Number(media.size);
  return {
    type: 'file',
    url: media.url,
    name: xss(cleanFileName(media.name)),
    size: Number.isFinite(size) && size >= 0 ? size : 0,
  };
}

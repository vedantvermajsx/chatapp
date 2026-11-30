const VIDEO_EXT = /\.(mp4|mov|avi|webm|mkv)$/i;

// Video renditions. "hd" is always the original upload. Keep in sync with the backend's addQualities.js.
export const VIDEO_HEIGHTS = [144, 360, 480, 720];

export function buildVideoQualities(url) {
  const qualities = {};
  for (const height of VIDEO_HEIGHTS) {
    qualities[`${height}p`] = url
      .replace('/upload/', `/upload/c_limit,h_${height},q_auto/`)
      .replace(VIDEO_EXT, '.mp4');
  }
  qualities.hd = url;
  return qualities;
}

export function _addQualities(data) {
  if (!data.url || data.type === 'gif' || data.type === 'file') {
    return data;
  }
  data.thumbnail = data.url.replace("/upload", "/upload/fl_lossy,q_20,w_200").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.low = data.url.replace("/upload", "/upload/fl_lossy,q_40").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.mid = data.url.replace("/upload", "/upload/fl_lossy,q_60").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.hd = data.url.replace("/upload", "/upload/fl_lossy,q_100").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');

  if (data.type === 'video') {
    data.qualities = buildVideoQualities(data.url);
  }

  return data;
}

import { SUPPORTED_FORMATS, MAX_GENERIC_FILE_MB, BLOCKED_FILE_EXTENSIONS } from './constants.js';

export function isGenericFile(file) {
  return !Object.values(SUPPORTED_FORMATS).some((types) => types.includes(file?.type));
}

export function getFileExtension(name = '') {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function isBlockedFile(file) {
  return BLOCKED_FILE_EXTENSIONS.includes(getFileExtension(file?.name));
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function getMediaMeta(mimetype) {
  if (mimetype.startsWith('video/')) {
    return { mediaType: 'video', resourceType: 'video' };
  } else if (mimetype.startsWith('audio/')) {
    return { mediaType: 'audio', resourceType: 'video' };
  } else if (mimetype === 'image/gif') {
    return { mediaType: 'gif', resourceType: 'image' };
  }
  return { mediaType: 'image', resourceType: 'image' };
}

// Cloudinary free plan: 100MB for video/audio, 10MB for everything else
export function getMaxFileSize(mimetype = '', file = null) {
  if (file && isGenericFile(file)) return MAX_GENERIC_FILE_MB * 1024 * 1024;
  const { resourceType } = getMediaMeta(mimetype);
  return (resourceType === 'video' ? 100 : 10) * 1024 * 1024;
}

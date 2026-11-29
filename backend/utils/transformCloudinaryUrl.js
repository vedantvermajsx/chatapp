export const AVATAR_TRANSFORMATION = 'w_200,h_200,c_fill';

const TRANSFORM_SEGMENT = /^[a-z]{1,3}_[^/]*$/i;
const VERSION_SEGMENT = /^v\d+$/;

/**
 * Bakes a Cloudinary transformation into the URL itself.
 * Idempotent: any transformation already present (w_200,h_200,c_fill, fl_lossy,q_20,w_200, ...)
 * is stripped first, so running it twice gives the same URL.
 * Non-Cloudinary URLs (no "/upload/") are returned untouched.
 */
function transformCloudinaryUrl(url, transformations = AVATAR_TRANSFORMATION) {
  if (!url || typeof url !== 'string') return url;

  const marker = '/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const base = url.slice(0, idx + marker.length);
  const segments = url.slice(idx + marker.length).split('/');

  // Everything before the version segment (v123...) is a transformation.
  const versionIdx = segments.findIndex((s) => VERSION_SEGMENT.test(s));
  if (versionIdx > 0) {
    segments.splice(0, versionIdx);
  } else {
    // No version segment: drop leading transformation-looking segments, never the last one (the file).
    while (segments.length > 1 && TRANSFORM_SEGMENT.test(segments[0])) segments.shift();
  }

  return `${base}${transformations}/${segments.join('/')}`;
}

export default transformCloudinaryUrl;

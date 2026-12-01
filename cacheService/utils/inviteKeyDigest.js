import crypto from 'crypto';

/**
 * Invite-key digest helpers for the cache service.
 *
 * The cache deliberately has no secret and never generates or hashes invite
 * keys. It only stores the digest ("cachedKey") the backend produced and
 * compares presented digests in constant time. Generation and hashing live in
 * the backend, which owns INVITE_KEY_SECRET.
 */

// The backend hashes with HMAC-SHA256 and hex-encodes the result.
const CACHED_KEY_PATTERN = /^[a-f0-9]{64}$/i;

export function normalizeCachedKey(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidCachedKey(value) {
  return CACHED_KEY_PATTERN.test(normalizeCachedKey(value));
}

// Constant-time comparison that tolerates differing lengths.
export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

import crypto from 'crypto';

/**
 * The one and only secret behind invite-key hashing.
 *
 * Deliberately NOT shared with KEY_ENCRYPTION_SECRET: that key protects
 * reversible private keys in the backend, and reusing key material across two
 * different cryptographic purposes is exactly what we don't want. Invite keys
 * are ephemeral (30 min), so a separate secret costs nothing to rotate — any
 * live key simply stops verifying and the admin mints a new one.
 */
function resolveSecret() {
  const secret = process.env.INVITE_KEY_SECRET;
  if (typeof secret === 'string' && secret.trim()) return secret.trim();

  if (process.env.NODE_ENV === 'production') {
    throw new Error('INVITE_KEY_SECRET is required in production');
  }

  // Local/dev only. Deterministic so a dev restart doesn't invalidate the key
  // the admin is looking at.
  return 'dev-fallback-invite-key-secret-change-me';
}

const SECRET = crypto.createHash('sha256').update(resolveSecret()).digest();

// 31 unambiguous characters: no 0/O, 1/I/L or U/V confusion, so a key read off
// a screen is still typed correctly. 31^8 ~ 8.5e11 combinations.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_KEY_LENGTH = 8;

export function generateInviteKey(length = INVITE_KEY_LENGTH) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return out;
}

export function normalizeInviteKey(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidInviteKeyFormat(key) {
  return typeof key === 'string' && key.length === INVITE_KEY_LENGTH && [...key].every((c) => ALPHABET.includes(c));
}

/**
 * One-way, secret-keyed digest of an invite key.
 *
 * This is the ONLY form of the key the cache ever holds. It doubles as the
 * lookup index, so a presented key can be checked in O(1) without the server
 * ever being able to reconstruct the original.
 *
 * HMAC (rather than a bare hash) matters: an attacker holding a cache dump
 * still cannot brute-force the 31^8 keyspace offline without the secret.
 */
export function hashInviteKey(key) {
  return crypto.createHmac('sha256', SECRET).update(normalizeInviteKey(key), 'utf8').digest('hex');
}

// Constant-time comparison that tolerates differing lengths.
export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

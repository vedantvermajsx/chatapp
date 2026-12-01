import crypto from 'crypto';
import { env } from './env.js';

/**
 * Invite-key generation and hashing. Deliberately backend-only: the cache
 * service never sees this secret, so it can store a digest but cannot mint a
 * key, verify one, or brute-force the stored digests.
 */
const SECRET = crypto.createHash('sha256').update(env.inviteKeySecret).digest();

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
 * One-way, secret-keyed digest of an invite key. This is the only form sent to
 * or stored by the cache service; the plaintext never leaves the backend except
 * in the response to the admin who minted it.
 *
 * HMAC (rather than a bare hash) matters: even someone holding both a cache dump
 * and the HMAC digest cannot recover the key without this secret.
 */
export function hashInviteKey(key) {
  return crypto.createHmac('sha256', SECRET).update(normalizeInviteKey(key), 'utf8').digest('hex');
}

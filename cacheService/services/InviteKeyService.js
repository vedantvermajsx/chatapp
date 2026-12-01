import { inviteCache } from './CacheService.js';
import {
  generateInviteKey,
  hashInviteKey,
  isValidInviteKeyFormat,
  normalizeInviteKey,
  safeEqual,
} from '../utils/inviteKeyCrypto.js';

// Invite keys are deliberately never written to MongoDB. Only a one-way,
// secret-keyed hash is kept here, and only for 30 minutes: even this service
// cannot recover a key after it was handed to the admin.
const TTL_SECONDS = Math.max(60, parseInt(process.env.INVITE_KEY_TTL_SECONDS, 10) || 30 * 60);

const roomIndexKey = (roomId) => `room:invite:${roomId}`;
const keyEntryKey = (hash) => `room:invitek:${hash}`;

class InviteKeyService {
  constructor() {
    this.sweeper = null;
  }

  get ttlSeconds() {
    return TTL_SECONDS;
  }

  get ttlMs() {
    return TTL_SECONDS * 1000;
  }

  /**
   * Reads already reject expired entries; this just reclaims the memory of keys
   * nobody ever tried to use again. TTL is per entry, so a sweep is a no-op
   * until at least one key has timed out.
   */
  startSweeper() {
    if (this.sweeper) return;
    this.sweeper = setInterval(() => {
      try {
        inviteCache.sweepExpired();
      } catch (err) {
        console.error('[InviteKeyService] sweep failed:', err.message);
      }
    }, Math.max(30_000, Math.floor(TTL_SECONDS / 4) * 1000));
    this.sweeper?.unref?.();
  }

  /**
   * Mint a fresh key for a room, revoking any key the room still holds.
   * The plaintext leaves this function exactly once (to the admin); only its
   * hash is retained, so it can be verified but never re-read.
   */
  async generate(roomId) {
    const id = String(roomId);
    await this.revoke(id);

    const key = generateInviteKey();
    const hash = hashInviteKey(key);
    const expiresAt = Date.now() + this.ttlMs;

    inviteCache.set(keyEntryKey(hash), { roomId: id, hash, expiresAt }, TTL_SECONDS);
    inviteCache.set(roomIndexKey(id), { hash, expiresAt }, TTL_SECONDS);

    return { key, expiresAt };
  }

  /** Is there currently a live key for this room? */
  status(roomId) {
    const id = String(roomId);
    const entry = inviteCache.get(roomIndexKey(id));
    if (!entry) return { active: false, expiresAt: null };

    // The room index and the key entry share a TTL, but only one of them may
    // have been reclaimed — never report a key we can no longer serve.
    const keyEntry = inviteCache.get(keyEntryKey(entry.hash));
    if (!keyEntry || entry.expiresAt <= Date.now()) {
      inviteCache.delete(roomIndexKey(id));
      inviteCache.delete(keyEntryKey(entry.hash));
      return { active: false, expiresAt: null };
    }
    return { active: true, expiresAt: entry.expiresAt };
  }

  /** Prove a presented key belongs to `roomId`. */
  verify(roomId, rawKey) {
    const resolved = this.resolve(rawKey);
    if (!resolved) return false;
    return resolved.roomId === String(roomId);
  }

  /** Turn a presented key into the room it unlocks (null when unknown/expired). */
  resolve(rawKey) {
    const key = normalizeInviteKey(rawKey);
    if (!isValidInviteKeyFormat(key)) return null;

    const hash = hashInviteKey(key);
    const entry = inviteCache.get(keyEntryKey(hash));
    if (!entry) return null;

    if (entry.expiresAt <= Date.now()) {
      inviteCache.delete(keyEntryKey(hash));
      inviteCache.delete(roomIndexKey(entry.roomId));
      return null;
    }

    if (!safeEqual(entry.hash, hash)) return null;

    return { roomId: entry.roomId, expiresAt: entry.expiresAt };
  }

  async revoke(roomId) {
    const id = String(roomId);
    const entry = inviteCache.get(roomIndexKey(id));
    if (entry) inviteCache.delete(keyEntryKey(entry.hash));
    return inviteCache.delete(roomIndexKey(id));
  }
}

export default new InviteKeyService();

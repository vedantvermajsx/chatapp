import { inviteCache } from './CacheService.js';
import { isValidCachedKey, normalizeCachedKey, safeEqual } from '../utils/inviteKeyDigest.js';

/**
 * Private-group invite-key storage.
 *
 * The backend generates the key and hashes it; this service only keeps the
 * digest ("cachedKey") next to the room it unlocks. It can therefore answer two
 * questions without ever seeing a secret:
 *
 *   - does this digest belong to this room?  (check)
 *   - which room does this digest unlock?   (resolve)
 *
 * A cache dump exposes only HMAC digests, which cannot be reversed or
 * brute-forced without INVITE_KEY_SECRET (backend-only).
 */

const roomIndexKey = (roomId) => `room:invite:${roomId}`;
const keyEntryKey = (cachedKey) => `room:invitekey:${cachedKey}`;

class InviteKeyService {
  constructor() {
    this.sweeper = null;
  }

  /**
   * Reads already reject expired entries; this just reclaims the memory of keys
   * nobody ever tried to use again.
   */
  startSweeper() {
    if (this.sweeper) return;
    this.sweeper = setInterval(() => {
      try {
        inviteCache.sweepExpired();
      } catch (err) {
        console.error('[InviteKeyService] sweep failed:', err.message);
      }
    }, 60_000);
    this.sweeper?.unref?.();
  }

  /**
   * Store the backend-produced digest for its remaining lifetime, replacing any
   * key the room still holds. No generation or hashing happens here.
   */
  store(roomId, { cachedKey, expiresAt } = {}) {
    const id = roomId == null ? '' : String(roomId);
    const key = normalizeCachedKey(cachedKey);
    const expiry = Number(expiresAt);

    if (!id) throw new Error('roomId is required');
    if (!isValidCachedKey(key)) throw new Error('cachedKey must be a valid invite-key digest');
    if (!Number.isFinite(expiry) || expiry <= Date.now()) {
      throw new Error('expiresAt must be a future timestamp');
    }

    this.revoke(id);

    // Keep only the remaining TTL; the backend owns the overall lifetime.
    const ttlSeconds = Math.max(1, Math.ceil((expiry - Date.now()) / 1000));
    inviteCache.set(keyEntryKey(key), { roomId: id, cachedKey: key, expiresAt: expiry }, ttlSeconds);
    inviteCache.set(roomIndexKey(id), { cachedKey: key, expiresAt: expiry }, ttlSeconds);

    return { active: true, expiresAt: expiry };
  }

  /** Is there currently a live key for this room? */
  status(roomId) {
    const id = String(roomId);
    const entry = inviteCache.get(roomIndexKey(id));
    if (!entry) return { active: false, expiresAt: null };

    // The room index and the key entry share a TTL, but only one of them may
    // have been reclaimed — never report a key we can no longer serve.
    const keyEntry = inviteCache.get(keyEntryKey(entry.cachedKey));
    if (!keyEntry || entry.expiresAt <= Date.now()) {
      inviteCache.delete(roomIndexKey(id));
      inviteCache.delete(keyEntryKey(entry.cachedKey));
      return { active: false, expiresAt: null };
    }
    return { active: true, expiresAt: entry.expiresAt };
  }

  /** Does this digest match the live key for `roomId`? */
  check(roomId, cachedKey) {
    const id = String(roomId);
    const key = normalizeCachedKey(cachedKey);
    if (!isValidCachedKey(key)) return false;

    const entry = inviteCache.get(roomIndexKey(id));
    if (!entry) return false;

    if (entry.expiresAt <= Date.now()) {
      inviteCache.delete(roomIndexKey(id));
      inviteCache.delete(keyEntryKey(entry.cachedKey));
      return false;
    }

    const keyEntry = inviteCache.get(keyEntryKey(key));
    if (!keyEntry || keyEntry.expiresAt <= Date.now()) return false;

    // Constant-time comparison, and confirm the digest is bound to this room.
    return safeEqual(entry.cachedKey, key) && keyEntry.roomId === id;
  }

  /** Turn a presented digest into the room it unlocks (null when unknown/expired). */
  resolve(cachedKey) {
    const key = normalizeCachedKey(cachedKey);
    if (!isValidCachedKey(key)) return null;

    const entry = inviteCache.get(keyEntryKey(key));
    if (!entry) return null;

    if (entry.expiresAt <= Date.now()) {
      inviteCache.delete(keyEntryKey(key));
      inviteCache.delete(roomIndexKey(entry.roomId));
      return null;
    }

    if (!safeEqual(entry.cachedKey, key)) return null;

    return { roomId: entry.roomId, expiresAt: entry.expiresAt };
  }

  revoke(roomId) {
    const id = String(roomId);
    const entry = inviteCache.get(roomIndexKey(id));
    if (entry) inviteCache.delete(keyEntryKey(entry.cachedKey));
    return inviteCache.delete(roomIndexKey(id));
  }
}

export default new InviteKeyService();

import roomCacheClient from '../database/roomCacheClient.js';
import { env } from '../utils/env.js';
import {
  generateInviteKey,
  hashInviteKey,
  isValidInviteKeyFormat,
  normalizeInviteKey,
} from '../utils/inviteKeyCrypto.js';

/**
 * Private-group invite keys.
 *
 * The key is generated and hashed here; the cache service is only a TTL store
 * for the hash. That keeps every rule (format, TTL, hashing) in one service and
 * keeps the secret out of the cache.
 */
class InviteKeyService {
  get ttlSeconds() {
    return env.inviteKeyTtlSeconds;
  }

  /**
   * Mint a fresh key, revoking any key the room still holds. The plaintext is
   * returned exactly once, and only after the cache confirms it stored the hash.
   */
  async generate(roomId) {
    const key = generateInviteKey();
    const cachedKey = hashInviteKey(key);
    const expiresAt = Date.now() + this.ttlSeconds * 1000;

    const stored = await roomCacheClient.storeInviteKey(roomId, { cachedKey, expiresAt });
    if (!stored?.active) {
      throw new Error('Cache service did not confirm the invite key');
    }

    return { key, expiresAt };
  }

  /** Whether a key is currently live for this room, and until when. */
  async status(roomId) {
    return roomCacheClient.getInviteKeyStatus(roomId);
  }

  /** Prove a presented key belongs to `roomId`. */
  async verify(roomId, rawKey) {
    const key = normalizeInviteKey(rawKey);
    if (!isValidInviteKeyFormat(key)) return false;
    return roomCacheClient.checkInviteKey(roomId, hashInviteKey(key));
  }

  /** Turn a presented key into the room it unlocks (null when unknown/expired). */
  async resolve(rawKey) {
    const key = normalizeInviteKey(rawKey);
    if (!isValidInviteKeyFormat(key)) return null;
    return roomCacheClient.resolveInviteKey(hashInviteKey(key));
  }
}

export default new InviteKeyService();

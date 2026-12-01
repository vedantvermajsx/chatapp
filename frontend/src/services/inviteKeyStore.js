/**
 * The invite key for a private group is shown to its admin exactly once, at the
 * moment the server mints it. This keeps that key on the device for the same
 * 30 minutes the server keeps its hash, so the admin can copy it again without
 * regenerating (which would revoke the key already shared).
 *
 * Expired entries are deleted on every read, and the whole store is wiped on
 * logout.
 */
const STORAGE_KEY = 'chatnow.inviteKeys.v1';

class InviteKeyStore {
  constructor(storageKey = STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  readAll() {
    try {
      const parsed = JSON.parse(localStorage.getItem(this.storageKey) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  writeAll(map) {
    try {
      if (Object.keys(map).length === 0) localStorage.removeItem(this.storageKey);
      else localStorage.setItem(this.storageKey, JSON.stringify(map));
    } catch {
      /* private mode / quota — the in-memory copy still works */
    }
  }

  /** Drop anything past its server-provided expiry. */
  pruneExpired(now = Date.now()) {
    const map = this.readAll();
    let changed = false;

    for (const [roomId, entry] of Object.entries(map)) {
      if (!entry?.expiresAt || entry.expiresAt <= now) {
        delete map[roomId];
        changed = true;
      }
    }

    if (changed) this.writeAll(map);
    return map;
  }

  save({ roomId, groupName, inviteKey, expiresAt }) {
    if (!roomId || !inviteKey || !expiresAt || expiresAt <= Date.now()) return;

    const map = this.pruneExpired();
    map[String(roomId)] = {
      roomId: String(roomId),
      groupName: groupName || '',
      inviteKey,
      expiresAt,
    };
    this.writeAll(map);
  }

  /** The still-valid key for a room, or null. */
  get(roomId) {
    if (!roomId) return null;
    const entry = this.pruneExpired()[String(roomId)];
    if (!entry || entry.expiresAt <= Date.now()) return null;
    return entry;
  }

  clear(roomId) {
    if (!roomId) return;
    const map = this.readAll();
    if (!(String(roomId) in map)) return;
    delete map[String(roomId)];
    this.writeAll(map);
  }

  clearAll() {
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      /* ignore */
    }
  }
}

const inviteKeyStore = new InviteKeyStore();
export default inviteKeyStore;

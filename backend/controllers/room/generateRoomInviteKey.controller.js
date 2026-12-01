import roomCacheClient from '../../database/roomCacheClient.js';

/**
 * Admin-only: mint a fresh invite key for a private group.
 * Any previously issued key for that group is revoked in the same call.
 */
export async function generateRoomInviteKey(req, res) {
  try {
    const issued = await roomCacheClient.generateInviteKey(req.room._id);

    if (!issued?.inviteKey) {
      return res.status(503).json({ message: 'Could not generate an invite key right now' });
    }

    return res.status(201).json({
      inviteKey: issued.inviteKey,
      expiresAt: issued.expiresAt,
      ttlSeconds: issued.ttlSeconds,
    });
  } catch (err) {
    console.error('[generateRoomInviteKey] error:', err.message);
    return res.status(500).json({ message: err.message });
  }
}

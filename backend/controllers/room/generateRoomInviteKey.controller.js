import inviteKeyService from '../../services/InviteKeyService.js';

/**
 * Admin-only: mint a fresh invite key for a private group.
 * Any previously issued key for that group is revoked in the same call.
 */
export async function generateRoomInviteKey(req, res) {
  try {
    const { key, expiresAt } = await inviteKeyService.generate(req.room._id);

    return res.status(201).json({
      inviteKey: key,
      expiresAt,
      ttlSeconds: inviteKeyService.ttlSeconds,
    });
  } catch (err) {
    console.error('[generateRoomInviteKey] error:', err.message);
    return res.status(503).json({ message: 'Could not generate an invite key right now' });
  }
}

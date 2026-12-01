import inviteKeyService from '../../services/InviteKeyService.js';

/** Turn a cached digest alone into the private room it unlocks. */
export const resolveInviteKey = async (req, res) => {
  try {
    const resolved = inviteKeyService.resolve(req.body?.cachedKey);
    if (!resolved) return res.status(404).json({ valid: false, roomId: null });
    res.json({ valid: true, roomId: resolved.roomId, expiresAt: resolved.expiresAt });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

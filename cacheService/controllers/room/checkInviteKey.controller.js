import inviteKeyService from '../../services/InviteKeyService.js';

/** Compare a presented digest against the one cached for the room in the path. */
export const checkInviteKey = async (req, res) => {
  try {
    const valid = inviteKeyService.check(req.params.id, req.body?.cachedKey);
    res.json({ valid });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

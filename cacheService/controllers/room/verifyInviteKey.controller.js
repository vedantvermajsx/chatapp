import inviteKeyService from '../../services/InviteKeyService.js';

/** Prove a key belongs to the room in the path. */
export const verifyInviteKey = async (req, res) => {
  try {
    const valid = inviteKeyService.verify(req.params.id, req.body?.key);
    res.json({ valid });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

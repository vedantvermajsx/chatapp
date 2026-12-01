import inviteKeyService from '../../services/InviteKeyService.js';

/** Whether a key is currently live for a private room, and until when. */
export const getInviteKeyStatus = async (req, res) => {
  try {
    res.json({ ...inviteKeyService.status(req.room._id), ttlSeconds: inviteKeyService.ttlSeconds });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

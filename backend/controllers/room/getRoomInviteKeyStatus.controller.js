import inviteKeyService from '../../services/InviteKeyService.js';

/** Admin-only: is a key currently live for this private group, and until when? */
export async function getRoomInviteKeyStatus(req, res) {
  try {
    const status = await inviteKeyService.status(req.room._id);
    return res.json({ ...status, ttlSeconds: inviteKeyService.ttlSeconds });
  } catch (err) {
    console.error('[getRoomInviteKeyStatus] error:', err.message);
    return res.status(500).json({ message: err.message });
  }
}

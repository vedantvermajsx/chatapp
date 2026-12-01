import inviteKeyService from '../../services/InviteKeyService.js';

/** Whether a cached invite-key digest is currently live for a private room. */
export const getInviteKeyStatus = async (req, res) => {
  try {
    res.json(inviteKeyService.status(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

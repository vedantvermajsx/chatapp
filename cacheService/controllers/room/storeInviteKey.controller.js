import inviteKeyService from '../../services/InviteKeyService.js';

/** Store the backend-produced invite-key digest for a private room. */
export const storeInviteKey = async (req, res) => {
  try {
    const result = inviteKeyService.store(req.params.id, {
      cachedKey: req.body?.cachedKey,
      expiresAt: req.body?.expiresAt,
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

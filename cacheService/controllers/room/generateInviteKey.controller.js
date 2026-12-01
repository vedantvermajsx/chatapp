import inviteKeyService from '../../services/InviteKeyService.js';

/** Mint a fresh key for a private room, revoking the one it held. */
export const generateInviteKey = async (req, res) => {
  try {
    const { key, expiresAt } = await inviteKeyService.generate(req.room._id);
    res.status(201).json({ inviteKey: key, expiresAt, ttlSeconds: inviteKeyService.ttlSeconds });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

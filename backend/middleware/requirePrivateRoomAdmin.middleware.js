import roomCacheClient from '../database/roomCacheClient.js';

/**
 * Gate every invite-key endpoint: only a private group's admin may mint or
 * inspect its key. Runs before the controllers so each one stays a single,
 * thin operation.
 */
export async function requirePrivateRoomAdmin(req, res, next) {
  try {
    const { roomId } = req.params;
    const room = await roomCacheClient.getRoomById(roomId);

    if (!room || room.isDeleted) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const isAdmin =
      String(room.groupAdmin) === String(req.user._id) || req.user.role === 'admin';

    if (!isAdmin) {
      return res.status(403).json({ message: 'Only the group admin can manage invite keys' });
    }

    if (!room.isPrivate) {
      return res.status(400).json({ message: 'Invite keys only apply to private groups' });
    }

    req.room = room;
    next();
  } catch (err) {
    console.error('[requirePrivateRoomAdmin] error:', err.message);
    return res.status(500).json({ message: err.message });
  }
}

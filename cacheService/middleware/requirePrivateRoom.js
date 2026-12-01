import roomCacheService from '../services/RoomCacheService.js';

/**
 * Data precondition for every invite-key operation: a key may only exist for a
 * live, private room.
 *
 * Note what this deliberately does NOT do: check whether the caller is the
 * group admin. Inter-service requests carry no end-user identity — the HMAC
 * middleware authenticates the *service*, not a person, and never sets
 * req.user. Admin authorization belongs to the backend, which has the user.
 * This service is a trusted data layer behind that check.
 */
export async function requirePrivateRoom(req, res, next) {
  try {
    const room = await roomCacheService.getRoomById(req.params.id);

    if (!room || room.isDeleted) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (!room.isPrivate) {
      return res.status(400).json({ message: 'Invite keys only apply to private groups' });
    }

    req.room = room;
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

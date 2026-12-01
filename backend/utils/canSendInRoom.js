import { isAdminUser } from '../middleware/admin.middleware.js';

/**
 * Read-only rooms accept posts from the room owner and global admins only.
 * Everyone else is a reader. Normal rooms are unaffected.
 */
export function canSendInRoom(room, user) {
  if (!room?.readOnly) return true;

  const adminId = room.groupAdmin;
  const userId = user?._id;
  const isOwner = adminId != null && userId != null && String(adminId) === String(userId);

  return isOwner || isAdminUser(user);
}

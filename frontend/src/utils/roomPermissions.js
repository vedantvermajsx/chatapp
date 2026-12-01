/** The room creator owns the room; global admins get the same privileges. */
export function isRoomAdmin(room, user) {
  const adminId = room?.groupAdmin;
  const userId = user?._id ?? user?.id;
  if (adminId == null || userId == null) return false;
  return String(adminId) === String(userId);
}

/** Readers in a read-only room have no composer; admins can still post. */
export function canSendInRoom(room, user) {
  if (!room?.readOnly) return true;
  return isRoomAdmin(room, user) || !!(user?.isAdmin || user?.role === 'admin');
}

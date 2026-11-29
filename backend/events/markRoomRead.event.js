import { activeRooms } from '../socket.js';
import unreadCacheClient from '../database/unreadCacheClient.js';
import lastReadCacheClient from '../database/lastReadCacheClient.js';
import { publish } from '../utils/messageBroker.js';

const handleMarkRoomRead = (socket) => async ({ roomId, messageId, timestamp } = {}) => {
  if (roomId === undefined || roomId === null || roomId === '') return;

  const normalizedRoomId = String(roomId);
  if (normalizedRoomId === 'undefined' || normalizedRoomId === 'null') return;

  const userId = socket.user?._id || socket.user?.id;
  if (!userId) return;

  activeRooms.set(String(userId), normalizedRoomId);

  try {
    const lastReadAt = timestamp ? new Date(timestamp) : new Date();
    if (Number.isNaN(lastReadAt.getTime())) return;

    publish('notification.lastread.room', {
      userId,
      roomId: normalizedRoomId,
      messageId: messageId ?? null,
      lastReadAt: lastReadAt.toISOString(),
    });

    unreadCacheClient.reset(userId, `room_${normalizedRoomId}`).catch(err => {
      console.error('[markRoomRead] unreadCache reset error:', err.message);
    });
    lastReadCacheClient.setRoom(userId, normalizedRoomId, { messageId: messageId ?? null, lastReadAt }).catch(() => {});

    socket.emit('roomReadAck', { roomId: normalizedRoomId });
  } catch (err) {
    console.error('[markRoomRead] error:', err);
  }
};

export default handleMarkRoomRead;

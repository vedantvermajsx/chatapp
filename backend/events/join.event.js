import { onlineUsers } from '../socket.js';
import { disconnectTimers } from './disconnect.event.js';
import userCacheClient from '../database/userCacheClient.js';
import roomCacheClient from '../database/roomCacheClient.js';
import { publish } from '../utils/messageBroker.js';
import { flushBufferedSignals } from '../utils/callSessions.js';

/**
 * Registers presence for the authenticated socket.
 *
 * Identity is taken exclusively from `socket.user` (set by the socket auth
 * middleware). The payload of the legacy `join` event is deliberately ignored:
 * trusting client-supplied userId/role/username let any authenticated user
 * subscribe to another user's personal room (DMs, call signaling, presence).
 */
export default function handleJoin(socket, io) {
  return async () => {
    const userId = String(socket.user?._id || socket.user?.id || '');
    if (!userId || userId === 'undefined' || userId === 'null') {
      console.warn('[socket] join ignored: socket has no authenticated user');
      return;
    }

    const { role, username, gender } = socket.user;

    const pendingTimer = disconnectTimers.get(userId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      disconnectTimers.delete(userId);
    }

    socket.join(userId);

    try {
      const memberRooms = await roomCacheClient.getRoomsByUserId(userId);
      for (const room of memberRooms) {
        socket.join(String(room._id));
      }
      if (memberRooms.length > 0) {
        console.log(`[socket] ${username} auto-rejoined ${memberRooms.length} room(s)`);
      }
    } catch (err) {
      console.error('[socket] failed to auto-rejoin rooms for', username, err.message);
    }

    onlineUsers.set(userId, {
      socketId: socket.id,
      userId,
      role,
      username,
      gender,
    });

    // Replay offers/ICE buffered while the callee was away. Always use the
    // authenticated id here as well.
    flushBufferedSignals(socket, userId);

    const lastSeen = new Date();

    try {
      await userCacheClient.updateUserById(userId, {
        isOnline: true,
        lastSeen,
      });
    } catch (err) {
      console.error('[socket] failed to update presence for', username, err.message);
    }

    publish('user.presence.online', {
      userId,
      lastSeen: lastSeen.toISOString(),
    });

    io.emit('userOnline', { userId });
    publish('userOnline', { userId });
  };
}

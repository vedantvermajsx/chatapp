import mongoose from 'mongoose';
import xss from 'xss';
import emitNewMessage from '../../emitters/newMessage.emitter.js';
import { enqueueMessage } from '../../utils/queueClient.js';
import { messageCacheClient } from '../../database/messageCacheClient.js';
import { onlineUsers } from '../../socket.js';
import { _addQualities } from '../../utils/addQualities.js';
import { sanitizeMedia } from '../../utils/sanitizeMedia.js';
import { compact } from '../../utils/compact.js';
import { resolveReplyTo } from '../../utils/resolveReplyTo.js';
import { isBlockedInRoom } from '../../utils/block/isBlockedInRoom.js';
import { getActiveBan } from '../../utils/block/getActiveBan.js';
import { getClientIp } from '../../utils/clientIp.js';
import roomCacheClient from '../../database/roomCacheClient.js';
import { canSendInRoom } from '../../utils/canSendInRoom.js';

export async function sendRoomMessage(req, res) {
  try {
    const { roomId, message, media, isSystemMessage, systemType, replyTo, taggedUser, iv, wrappedKey } = req.body;

    if (!roomId) {
      return res.status(400).json({ message: 'roomId required' });
    }

    const sender = req.user;

    const room = await roomCacheClient.getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    if (room.isDeleted) {
      return res.status(410).json({
        message: 'This room has been deleted',
        reason: 'room-deleted',
      });
    }

    const isMember = await roomCacheClient.hasMember(roomId, String(sender._id));
    if (!isMember) {
      return res.status(403).json({
        message: 'You are not a member of this room',
        reason: 'not-member',
      });
    }

    if (!canSendInRoom(room, sender)) {
      return res.status(403).json({
        message: 'Only the room admin can send messages in this room',
        reason: 'read-only',
      });
    }

    const senderIp = getClientIp(req);

    const activeBan = await getActiveBan(sender._id, senderIp);
    if (activeBan) {
      return res.status(403).json({
        message: 'You are blocked from sending messages',
        reason: 'banned',
        expiresAt: activeBan.expiresAt || null,
      });
    }

    if (await isBlockedInRoom(roomId, sender._id, senderIp)) {
      return res.status(403).json({
        message: 'You are blocked from messaging in this group',
        reason: 'blocked',
      });
    }

    const _id = new mongoose.Types.ObjectId().toString();
    const content = xss(message || '');
    const timestamp = new Date();
    const senderIdStr = String(sender._id);

    const senderEntry = onlineUsers.get(senderIdStr);
    const senderSocketId = senderEntry?.socketId || null;

    const safeTaggedUser = taggedUser ? String(taggedUser) : null;
    const resolvedReplyTo = replyTo
      ? await resolveReplyTo(replyTo, { type: 'room', roomId })
      : null;
    const messageData = {
      _id,
      content,
      senderId: senderIdStr,
      isSystemMessage: isSystemMessage || false,
      systemType: systemType || null,
      roomId,
      receiverId: null,
      media: sanitizeMedia(media),
      timestamp,
      taggedUser: safeTaggedUser,
      replyTo: resolvedReplyTo,
      iv: iv || null,
      wrappedKey: wrappedKey || null,
    };

    const payload = compact({
      _id,
      roomId,
      userId: senderIdStr,
      username: sender.username,
      text: content,
      iv: iv || null,
      isSystemMessage: isSystemMessage || false,
      systemType: systemType || null,
      timestamp,
      gender: sender.gender,
      avatar: sender.avatar,
      isOnline: sender.isOnline,
      lastSeen: sender.lastSeen,
      media: sanitizeMedia(media) ? _addQualities(sanitizeMedia(media)) : null,
      taggedUser: safeTaggedUser,
      replyTo: resolvedReplyTo,
      wrappedKey: wrappedKey || null,
    });

    enqueueMessage(messageData);
    emitNewMessage(roomId, payload, senderSocketId);

    messageCacheClient
      .appendRoomMessage(roomId, messageData)
      .catch(err =>
        console.error('[sendRoomMessage] cache append error:', err.message)
      );

    return res.status(201).json(compact(messageData));
  } catch (err) {
    console.error('[sendRoomMessage] error:', err);
    return res.status(500).json({ message: err.message });
  }
}

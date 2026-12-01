import mongoose from 'mongoose';
import emitNewMessage from '../../emitters/newMessage.emitter.js';
import emitUserJoinedRoom from '../../emitters/userJoinedRoom.emitter.js';
import emitRoomKeyNeeded from '../../emitters/roomKeyNeeded.emitter.js';
import { enqueueMessage, enqueueRoomMemberJoined } from '../../utils/queueClient.js';
import roomCacheClient from '../../database/roomCacheClient.js';
import inviteKeyService from '../../services/InviteKeyService.js';
import { messageCacheClient } from '../../database/messageCacheClient.js';
import unreadCacheClient from '../../database/unreadCacheClient.js';
import userCacheClient from '../../database/userCacheClient.js';

export async function joinRoom(req, res) {
  try {
    let { roomId, inviteKey } = req.body;
    const userId = req.user._id;
    const username = req.user.username;
    inviteKey = typeof inviteKey === 'string' ? inviteKey.trim() : '';

    // Join-by-key: the invite key alone identifies the private group. The raw
    // key is hashed in the backend before the cache sees anything.
    if (!roomId && inviteKey) {
      const resolved = await inviteKeyService.resolve(inviteKey);
      if (!resolved?.roomId) {
        return res.status(403).json({ message: 'Invalid or expired invite key', code: 'INVALID_INVITE_KEY' });
      }
      roomId = resolved.roomId;
    }

    if (!roomId) {
      return res.status(400).json({ message: 'roomId or inviteKey is required' });
    }

    const validCheck = await roomCacheClient.isValidRoomId(roomId);
    
    if (!validCheck || !validCheck.isValid) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const hasMember = await roomCacheClient.hasMember(roomId, userId);
    if (hasMember) {
      return res.json({ alreadyMember: true });
    }

    // Private groups are closed: no key, no entry — regardless of how the
    // caller arrived at the roomId.
    const roomMeta = await roomCacheClient.getRoomById(roomId);
    if (roomMeta?.isPrivate) {
      if (!inviteKey) {
        return res.status(403).json({
          message: 'This is a private group. Enter the invite key to join.',
          code: 'PRIVATE_ROOM',
        });
      }
      const validKey = await inviteKeyService.verify(roomId, inviteKey);
      if (!validKey) {
        return res.status(403).json({ message: 'Invalid or expired invite key', code: 'INVALID_INVITE_KEY' });
      }
    }

    const roomData = await roomCacheClient.addRoomMember(roomId, userId, {
      username,
      gender: req.user.gender,
      avatar: req.user.avatar,
      isOnline: true,
      publicKey: req.user.publicKey ?? null,
    });

    const _id = new mongoose.Types.ObjectId();
    const content = `${username} joined the group`;
    const timestamp = new Date();

    const messageData = {
      _id,
      content,
      senderId: userId,
      isSystemMessage: true,
      systemType: 'member-joined',
      roomId,
      receiverId: null,
      media: null,
      timestamp,
    };

    const payload = {
      _id: _id.toString(),
      roomId,
      userId,
      text: content,
      isSystemMessage: true,
      systemType: 'member-joined',
      timestamp,
    };

    unreadCacheClient.seedRoomOnJoin(userId, roomId);
    enqueueRoomMemberJoined(roomId, userId);
    enqueueMessage(messageData);
    emitNewMessage(roomId, payload);

    emitUserJoinedRoom(roomId, {
      roomId,
      userId,
      username,
      avatar: req.user.avatar,
      gender: req.user.gender,
      role: req.user.role,
    });

    
    await messageCacheClient.appendRoomMessage(roomId, messageData);

    try {
      const [memberIds, joiningUser] = await Promise.all([
        roomCacheClient.getRoomMemberIds(roomId),
        userCacheClient.getUserById(userId),
      ]);
      emitRoomKeyNeeded(roomId, memberIds || [], { userId, publicKey: joiningUser?.publicKey ?? null }, userId);
    } catch (e) {
      console.error('[joinRoom] roomKeyNeeded emit error:', e.message);
    }

    const { keyEncrypted, ...safeRoomData } = roomData || {};

    return res.status(200).json({ message: 'Joined room successfully', room: safeRoomData });
  } catch (err) {
    console.error('[joinRoom] error:', err);
    return res.status(500).json({ message: err.message });
  }
}
import mongoose from 'mongoose';
import xss from 'xss';
import emitNewPrivateMessage from '../../emitters/newPrivateMessage.emitter.js';
import { enqueueMessage } from '../../utils/queueClient.js';
import { messageCacheClient } from '../../database/messageCacheClient.js';
import { _addQualities } from '../../utils/addQualities.js';
import { sanitizeMedia } from '../../utils/sanitizeMedia.js';
import { compact } from '../../utils/compact.js';
import { resolveReplyTo } from '../../utils/resolveReplyTo.js';
import { isBlockedBetween } from '../../utils/block/isBlockedBetween.js';
import { getActiveBan } from '../../utils/block/getActiveBan.js';
import { getClientIp } from '../../utils/clientIp.js';

export async function sendPrivateMessage(req, res) {
  try {
    const { receiverId, content, media, isSystemMessage, systemType, replyTo, taggedUser, iv, senderKeyWrapped, receiverKeyWrapped } = req.body;

    if (!receiverId) {
      return res.status(400).json({ message: 'receiverId required' });
    }

    const sender = req.user;

    if (String(sender._id) === String(receiverId)) {
      return res.status(400).json({ message: 'Cannot send message to yourself' });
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

    if (await isBlockedBetween(sender._id, receiverId, senderIp)) {
      return res.status(403).json({
        message: 'You cannot message this user',
        reason: 'blocked',
      });
    }

    const _id = new mongoose.Types.ObjectId().toString();
    const sanitizedContent = xss(content || '');
    const timestamp = new Date();
    const senderIdStr = String(sender._id);
    const receiverIdStr = String(receiverId);
    const safeTaggedUser = taggedUser ? String(taggedUser) : null;
    const resolvedReplyTo = replyTo
      ? await resolveReplyTo(replyTo, { type: 'private', userA: senderIdStr, userB: receiverIdStr })
      : null;


    const messageData = {
      _id,
      content: sanitizedContent,
      senderId: senderIdStr,
      receiverId: receiverIdStr,
      roomId: null,
      media: sanitizeMedia(media),
      timestamp,
      status: 'sent',
      isSystemMessage: isSystemMessage || false,
      systemType: systemType || null,
      taggedUser: safeTaggedUser,
      replyTo: resolvedReplyTo,
      iv: iv || null,
      senderKeyWrapped: senderKeyWrapped || null,
      receiverKeyWrapped: receiverKeyWrapped || null,
    };

    const payload = compact({
      _id,
      senderId: senderIdStr,
      senderUsername: sender.username,
      username: sender.username,
      receiverId: receiverIdStr,
      content: sanitizedContent,
      iv: iv || null,
      senderKeyWrapped: senderKeyWrapped || null,
      receiverKeyWrapped: receiverKeyWrapped || null,
      timestamp,
      gender: sender.gender,
      avatar: sender.avatar,
      isOnline: sender.isOnline,
      lastSeen: sender.lastSeen,
      media: sanitizeMedia(media) ? _addQualities(sanitizeMedia(media)) : null,
      isSystemMessage: isSystemMessage || false,
      systemType: systemType || null,
      taggedUser: safeTaggedUser,
      replyTo: resolvedReplyTo,
    });

    enqueueMessage(messageData);

    emitNewPrivateMessage(senderIdStr, receiverIdStr, payload);

    messageCacheClient
      .appendPrivateMessage(senderIdStr, receiverIdStr, messageData)
      .catch(err =>
        console.error('[sendPrivateMessage] cache append error:', err.message)
      );

    return res.json(compact(messageData));
  } catch (err) {
    console.error('[sendPrivateMessage] error:', err);
    return res.status(500).json({ message: err.message });
  }
}

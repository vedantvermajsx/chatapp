import { enqueueRoomUpdate } from '../../utils/queueClient.js';
import emitRoomUpdated from '../../emitters/roomUpdated.emitter.js';
import roomCacheClient from '../../database/roomCacheClient.js';
import transformCloudinaryUrl from '../../utils/transformCloudinaryUrl.js';

export async function updateRoom(req, res) {
  try {
    const { roomId } = req.params;
    const { groupName, groupDescription, groupPic, readOnly } = req.body;

    // isPrivate decides who can even find/enter the group, so it is immutable
    // after creation. Reject loudly rather than silently ignoring the field:
    // an attempt to flip it is either a client bug or tampering worth seeing.
    const PROTECTED_ROOM_FIELDS = ['isPrivate', 'isDeleted', 'groupAdmin', 'groupMembers'];
    const attempted = PROTECTED_ROOM_FIELDS.filter((field) =>
      Object.prototype.hasOwnProperty.call(req.body || {}, field)
    );
    if (attempted.length) {
      console.warn(
        `[updateRoom] rejected protected field(s) ${attempted.join(', ')} on room ${roomId} from user ${req.user._id}`
      );
      return res.status(400).json({
        message: `${attempted.join(', ')} cannot be changed after the group is created`,
        code: 'PROTECTED_FIELD',
      });
    }

    const validCheck = await roomCacheClient.isValidRoomId(roomId);
    if (!validCheck || !validCheck.isValid) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const groupAdmin = await roomCacheClient.getRoomAdmin(roomId);
    
    if (groupAdmin !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admin can update room' });
    }
    
    const updates = {};
    
    if (groupName) {
      const exists = await roomCacheClient.getRoomByName(groupName);
      if (exists && String(exists._id) !== roomId) {
        return res.status(409).json({ message: 'Room name already taken' });
      }
      updates.groupName = groupName;
    }
    
    if (groupDescription !== undefined) updates.groupDescription = groupDescription;
    if (readOnly !== undefined) {
      updates.readOnly = readOnly === true || readOnly === 'true';
    }
    if (groupPic !== undefined) {
      const isCloudinaryUrl = typeof groupPic === 'string' &&
        /^https:\/\/res\.cloudinary\.com\//.test(groupPic);
      if (groupPic && !isCloudinaryUrl) {
        return res.status(400).json({ message: 'Invalid image URL' });
      }
      updates.groupPic = transformCloudinaryUrl(groupPic);
    }
    
    const cached = await roomCacheClient.getRoomById(roomId);
    if (!cached) {
      return res.status(404).json({ message: 'Room not found' });
    }

    updates.updatedAt = new Date();
    const updatedRoom = { ...cached, ...updates };
    await roomCacheClient.addRoomToCache(roomId, updatedRoom);
    enqueueRoomUpdate(roomId, updates);

    const { groupMembers, ...publicRoom } = updatedRoom;

    emitRoomUpdated(publicRoom);
    
    res.json({ message: 'Room updated successfully', room: publicRoom });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
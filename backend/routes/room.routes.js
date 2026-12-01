import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { getRooms } from '../controllers/room/getRooms.controller.js';
import { getJoinedRooms } from '../controllers/room/getJoinedRooms.controller.js';
import { getUnreadCounts } from '../controllers/room/getUnreadCounts.controller.js';
import { createRoom } from '../controllers/room/createRoom.controller.js';
import { joinRoom } from '../controllers/room/joinRoom.controller.js';
import { getRoomMembers } from '../controllers/room/getRoomMembers.controller.js';
import { updateRoom } from '../controllers/room/updateRoom.controller.js';
import { deleteRoom } from '../controllers/room/deleteRoom.controller.js';
import { leaveRoom } from '../controllers/room/leaveRoom.controller.js';
import { blockRoomUser, unblockRoomUser, getRoomBlockedUsers } from '../controllers/room/roomBlock.controller.js';
import { generateRoomInviteKey } from '../controllers/room/generateRoomInviteKey.controller.js';
import { getRoomInviteKeyStatus } from '../controllers/room/getRoomInviteKeyStatus.controller.js';
import { requirePrivateRoomAdmin } from '../middleware/requirePrivateRoomAdmin.middleware.js';

const router = Router();

router.get('/joined', authenticate, getJoinedRooms);
router.get('/unread', authenticate, getUnreadCounts);

router.get('/', authenticate, getRooms);
router.post('/create', authenticate, createRoom);
router.post('/join', authenticate, joinRoom);
router.post('/leave', authenticate, leaveRoom);
router.get('/:roomId/invite-key', authenticate, requirePrivateRoomAdmin, getRoomInviteKeyStatus);
router.post('/:roomId/invite-key', authenticate, requirePrivateRoomAdmin, generateRoomInviteKey);
router.get('/:roomId/blocked', authenticate, getRoomBlockedUsers);
router.post('/:roomId/block/:userId', authenticate, blockRoomUser);
router.delete('/:roomId/block/:userId', authenticate, unblockRoomUser);
router.get('/:roomId/members', authenticate, getRoomMembers);
router.put('/:roomId', authenticate, updateRoom);
router.delete('/:roomId', authenticate, deleteRoom);

export default router;

import express from 'express';
import { addRoom } from '../controllers/room/addRoom.controller.js';
import { getAllRooms } from '../controllers/room/getAllRooms.controller.js';
import { checkExists } from '../controllers/room/checkExists.controller.js';
import { hasMember } from '../controllers/room/hasMember.controller.js';
import { getAdmin } from '../controllers/room/getAdmin.controller.js';
import { refreshRoom } from '../controllers/room/refreshRoom.controller.js';
import { getRoomById } from '../controllers/room/getRoomById.controller.js';
import { getRoomByName } from '../controllers/room/getRoomByName.controller.js';
import { getRoomsByUser } from '../controllers/room/getRoomsByUser.controller.js';
import { getMembers } from '../controllers/room/getMembers.controller.js';
import { deleteRoom } from '../controllers/room/deleteRoom.controller.js';
import { getMemberIds } from '../controllers/room/getMemberIds.controller.js';
import { addRoomMember } from '../controllers/room/addRoomMember.controller.js';
import { removeRoomMember } from '../controllers/room/removeRoomMember.controller.js';
import { markRoomDeleted } from '../controllers/room/markRoomDeleted.controller.js';
import { getUserJoinedRooms } from '../controllers/room/getUserJoinedRooms.controller.js';
import { storeInviteKey } from '../controllers/room/storeInviteKey.controller.js';
import { getInviteKeyStatus } from '../controllers/room/getInviteKeyStatus.controller.js';
import { checkInviteKey } from '../controllers/room/checkInviteKey.controller.js';
import { resolveInviteKey } from '../controllers/room/resolveInviteKey.controller.js';
import { requirePrivateRoom } from '../middleware/requirePrivateRoom.js';

const router = express.Router();

router.post('/', addRoom);
router.get('/', getAllRooms);

// Private-group invite-key digests. The backend generates and hashes keys; this
// service only stores the digest, compares it, and resolves it to a room.
// Registered before the generic /:id routes so `invite-key` wins.
router.post('/invite-key/resolve', resolveInviteKey);
router.put('/:id/invite-key', requirePrivateRoom, storeInviteKey);
router.get('/:id/invite-key', requirePrivateRoom, getInviteKeyStatus);
router.post('/:id/invite-key/check', requirePrivateRoom, checkInviteKey);

router.get('/:id/exists', checkExists);
router.get('/:id/hasMember/:userId', hasMember);
router.get('/:id/admin', getAdmin);
router.post('/:id/refresh', refreshRoom);
router.get('/:id', getRoomById);
router.get('/name/:name', getRoomByName);
router.get('/user/:userId', getRoomsByUser);
router.get('/user/:userId/joined', getUserJoinedRooms);
router.get('/:id/members', getMembers);
router.delete('/:id', deleteRoom);
router.get('/:id/memberIds', getMemberIds);
router.post('/:id/members/add', addRoomMember);
router.post('/:id/members/remove', removeRoomMember);
router.post('/:id/mark-deleted', markRoomDeleted);

export default router;

import { userRooms } from '../socket.js';

export default function handleLeaveRoom(socket, io) {
  return (data) => {
    const raw = data && typeof data === 'object' ? data.roomId : data;
    if (raw === undefined || raw === null || raw === '') return;

    const roomId = String(raw);
    if (roomId === 'undefined' || roomId === 'null') return;

    socket.leave(roomId);
    const rooms = userRooms.get(socket.id);
    if (rooms) {
      userRooms.set(socket.id, rooms.filter((r) => r !== roomId));
    }
  };
}

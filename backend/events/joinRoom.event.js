import { userRooms } from '../socket.js';

export default function handleJoinRoom(socket, io) {
  return (data) => {
    const raw = data && typeof data === 'object' ? data.roomId : data;
    if (raw === undefined || raw === null || raw === '') return;

    const roomId = String(raw);
    if (roomId === 'undefined' || roomId === 'null') return;

    socket.join(roomId);
    if (!userRooms.has(socket.id)) {
      userRooms.set(socket.id, []);
    }
    if (!userRooms.get(socket.id).includes(roomId)) {
      userRooms.get(socket.id).push(roomId);
    }
  };
}

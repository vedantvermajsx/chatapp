import Room from '../../models/room.model.js';

export async function handleRoomUpdated({ roomId, updates }) {
  try {
    await Room.findByIdAndUpdate(roomId, updates);
  } catch (err) {
    console.error(`[RoomProcessor] failed to update room ${roomId}:`, err.message);
    throw err;
  }
}

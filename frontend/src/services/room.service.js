import api from './api.js';

class RoomService {
  constructor() {
    this.basePath = '/rooms';
  }

  async getAllRooms(searchQuery = '') {
    const response = await api.get(`${this.basePath}`, {
      params: { search: searchQuery },
    });
    return response.data;
  }

  async getAllRoomsPaginated(searchQuery = '', page = 0, limit = 20) {
    const response = await api.get(`${this.basePath}`, {
      params: { search: searchQuery, skip: page * limit, limit },
    });
   
    const data = response.data;
    if (Array.isArray(data)) {
      return { rooms: data, hasMore: data.length === limit };
    }
    return data;
  }

  async getJoinedRooms() {
    const response = await api.get(`${this.basePath}/joined`);
    return response?.data;
  }

  async getUnreadCounts() {
    try {
      const response = await api.get(`${this.basePath}/unread`);
      return response.data;
    } catch {
      return {};
    }
  }

  async createRoom(groupName, groupDescription, publicKey, privateKey, isPrivate = false, readOnly = false) {
    const response = await api.post(`${this.basePath}/create`, {
      groupName,
      groupDescription,
      publicKey,
      privateKey,
      isPrivate,
      readOnly,
    });
    return response.data;
  }

  async joinRoom(roomId, extra = {}) {
    const response = await api.post(`${this.basePath}/join`, { roomId, ...extra });
    return response.data;
  }

  /** Join a private group using only its 8-character invite key. */
  async joinByInviteKey(inviteKey) {
    const response = await api.post(`${this.basePath}/join`, { roomId: null, inviteKey });
    return response.data;
  }

  /** Admin only: mint a fresh 30-minute key (revokes the previous one). */
  async generateInviteKey(roomId) {
    const response = await api.post(`${this.basePath}/${roomId}/invite-key`, {});
    return response.data;
  }

  /** Admin only: whether a key is currently live for this private group. */
  async getInviteKeyStatus(roomId) {
    try {
      const response = await api.get(`${this.basePath}/${roomId}/invite-key`);
      return response.data;
    } catch {
      return { active: false, expiresAt: null };
    }
  }

  async leaveRoom(roomId) {
    if(!roomId) return;
    const response = await api.post(`${this.basePath}/leave`, { roomId });
    return response.data;
  }



  async getRoomMembers(roomId, skip = 0, search = '') {
    const response = await api.get(`${this.basePath}/${roomId}/members`, {
      params: { skip, limit: 20, search }
    });
    return response.data;
  }

  async searchRoomMembers(roomId, query, limit = 6, signal) {
    const response = await api.get(`${this.basePath}/${roomId}/members`, {
      params: { search: query, skip: 0, limit },
      signal,
    });
    const raw = response.data;
    const members = Array.isArray(raw) ? raw : (raw.members ?? []);
    return members;
  }

  async deleteRoom(roomId) {
    const response = await api.delete(`${this.basePath}/${roomId}`);
    return response.data;
  }

  async blockRoomUser(roomId, userId) {
    const response = await api.post(`${this.basePath}/${roomId}/block/${userId}`);
    return response.data;
  }

  async unblockRoomUser(roomId, userId) {
    const response = await api.delete(`${this.basePath}/${roomId}/block/${userId}`);
    return response.data;
  }

  async getRoomBlockedUsers(roomId) {
    const response = await api.get(`${this.basePath}/${roomId}/blocked`);
    return response.data?.blocked || [];
  }

  async updateRoom(roomId, roomData) {
    const response = await api.put(`${this.basePath}/${roomId}`, roomData);
    return response.data;
  }
}

const roomService = new RoomService();
export default roomService;

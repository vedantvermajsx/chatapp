import axios from 'axios';
import http from 'http';
import https from 'https';
import dotenv from 'dotenv';
import { attachHmacInterceptor } from '../utils/hmacClient.js';
import { env } from '../utils/env.js';

dotenv.config();

class MessageCacheClient {
  constructor() {
    this.baseUrl = env.cacheServiceUrl;
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000,
      httpAgent: new http.Agent({ keepAlive: true, maxSockets: 1000 }),
      httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 1000 }),
    });
    attachHmacInterceptor(this.client);
    console.log('Message cache service:', this.baseUrl);
    
    this.roomMessageBatch = new Map();
    this.batchTimer = null;
  }

  async getRoomMessages(roomId, { userId, limit, before, after } = {}) {
    const response = await this.client.get(`/messages/room/${roomId}`, {
      params: { userId, limit, before, after },
    });
    return response.data;
  }

  async getPrivateMessages(userId, otherUserId, { limit, before, after } = {}) {
    const response = await this.client.get(`/messages/private/${userId}/${otherUserId}`, {
      params: { limit, before, after },
    });
    return response.data;
  }

  async getPrivateMessage(senderId, receiverId, messageId) {
    const response = await this.client.get(`/messages/private/${senderId}/${receiverId}/${messageId}`);
    return response.data;
  }

  async getRoomMessage(roomId, messageId) {
    const response = await this.client.get(`/messages/room/${roomId}/msg/${messageId}`);
    return response.data;
  }

  async getPrivateChats(userId) {
    const response = await this.client.get(`/messages/private-chats/${userId}`);
    return response.data.chats;
  }

  async invalidatePrivateMessages(userId, otherUserId) {
    try {
      await this.client.post('/messages/invalidate', { senderId: userId, receiverId: otherUserId }, { timeout: 30000 });
    } catch (err) {
      console.error('[MessageCacheClient] Error invalidating private messages:', err.message);
    }
  }

  async invalidateRoomMessages(roomId) {
    try {
      await this.client.post('/messages/invalidate', { roomId }, { timeout: 30000 });
    } catch (err) {
      console.error('[MessageCacheClient] Error invalidating room messages:', err.message);
    }
  }

  async appendRoomMessage(roomId, messageData) {
    if (!this.roomMessageBatch.has(roomId)) {
      this.roomMessageBatch.set(roomId, []);
    }
    this.roomMessageBatch.get(roomId).push(messageData);

    if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => this._flushRoomMessageBatch(), 200);
    }
  }

  async _flushRoomMessageBatch() {
    this.batchTimer = null;
    const batches = this.roomMessageBatch;
    this.roomMessageBatch = new Map();

    for (const [roomId, messages] of batches.entries()) {
      try {
        await this.client.post('/messages/append', { roomId, messages }, { timeout: 30000 });
      } catch (err) {
        console.error('[MessageCacheClient] Error appending room message:', err.message);
      }
    }
  }

  async appendPrivateMessage(senderId, receiverId, messageData) {
    try {
      await this.client.post('/messages/append', { senderId, receiverId, messages: [messageData] }, { timeout: 30000 });
    } catch (err) {
      console.error('[MessageCacheClient] Error appending private message:', err.message);
    }
  }
}

export const messageCacheClient = new MessageCacheClient();
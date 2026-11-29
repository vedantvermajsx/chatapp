import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

let isConnected = false;
let connectingPromise = null;

export const connectDB = async () => {
  if (isConnected) return;
  if (connectingPromise) return connectingPromise;

  connectingPromise = mongoose
    .connect(process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/chatnow')
    .then(() => {
      isConnected = true;
      connectingPromise = null;
      console.log('[CacheService] connected to MongoDB');
    })
    .catch((err) => {
      connectingPromise = null;
      console.error('[CacheService] MongoDB connection error:', err.message);
      throw err;
    });

  return connectingPromise;
};

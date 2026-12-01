import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bloomRoutes from './routes/bloom.routes.js';
import cacheRoutes from './routes/cache.routes.js';
import messageRoutes from './routes/message.routes.js';
import roomRoutes from './routes/room.routes.js';
import messageCountRoutes from './routes/messageCount.routes.js';
import userRoutes from './routes/user.routes.js';
import unreadRoutes from './routes/unread.routes.js';
import lastReadRoutes from './routes/lastRead.routes.js';
import deviceTokenRoutes from './routes/deviceToken.routes.js';
import blockRoutes from './routes/block.routes.js';
import cache from './services/CacheService.js';
import { connectDB } from './database/db.js';
import { internalLimiter } from './middleware/rateLimiter.js';
import { hmacAuth } from './middleware/hmacAuth.js';
import roomCacheService from './services/RoomCacheService.js';
import inviteKeyService from './services/InviteKeyService.js';
import { connectToBroker } from './broker.js';
import './services/MessageCacheService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];

app.use(cors({
  origin: allowedOrigins,
  methods: "GET,POST,PUT,DELETE,PATCH,OPTIONS",
  allowedHeaders: "Content-Type"
}));


app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "Cache & Bloom",
    timestamp: new Date().toISOString()
  });
});

app.use((req, res, next) => {
  console.log(`Incoming request: ${req.method} ${req.originalUrl} from ${req.ip}`);
  next();
});
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf.toString();
  }
}));


app.use(internalLimiter);


app.use(hmacAuth);

app.use('/cache', cacheRoutes);
app.use('/bloom', bloomRoutes);
app.use('/messages', messageRoutes);
app.use('/rooms', roomRoutes);
app.use('/users', userRoutes);
app.use('/unread', unreadRoutes);
app.use('/last-read', lastReadRoutes);
app.use('/device-tokens', deviceTokenRoutes);
app.use('/message-count', messageCountRoutes);
app.use('/blocks', blockRoutes);


app.get('/stats', (req, res) => {
  res.json(cache.getStats());
});

connectDB()
  .then(async () => {
   await roomCacheService.initialize();
   inviteKeyService.startSweeper();
   connectToBroker();
  
  const server = app.listen(PORT, () => {
      console.log(`Cache and Bloom service running on http://localhost:${PORT}`);
    });
    
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
    
    server.on('connection', (socket) => {
      socket.setNoDelay(true);
    });
  })
  .catch((err) => {
    console.error('[CacheService] failed to connect to MongoDB, exiting:', err.message);
    process.exit(1);
  });

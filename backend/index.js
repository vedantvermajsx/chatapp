import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { connectDB } from './database/db.js';
import { setupSocket } from './socket.js';
import authRoutes from './routes/auth.routes.js';
import roomRoutes from './routes/room.routes.js';
import messageRoutes from './routes/message.routes.js';
import userRoutes from './routes/user.routes.js';
import mediaRoutes from './routes/media.routes.js';
import callRoutes from './routes/call.routes.js';
import adminRoutes from './routes/admin.routes.js';
import reportRoutes from './routes/report.routes.js';
import { requestLogger } from './middleware/logger.js';
import { globalLimiter, authLimiter, messagingLimiter, uploadLimiter, adminLimiter } from './middleware/rateLimiter.js';
import { createChessRouter, setupChessSocket } from './games/chess/index.js';
import { createMinigamesRouter, setupMinigamesSocket } from './games/minigames/index.js';
import { bloomFilter } from './utils/bloomFilterService.js';
import { getClientOrigins } from './utils/clientOrigins.js';
import { assertRequiredEnv } from './utils/env.js';

const GAME_PATH = /^\/(start-chess|start-minigame|games\/)/;
const isSameOrigin = (req) => {
  try {
    return !!req.headers.origin && new URL(req.headers.origin).host === (req.get('x-forwarded-host') || req.get('host'));
  } catch { return false; }
};
const skipCorsForGames = (mw) => (req, res, next) => (GAME_PATH.test(req.path) || isSameOrigin(req) ? next() : mw(req, res, next));

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

server.on('connection', (socket) => {
  socket.setNoDelay(true);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

const allowedOrigins = new Set(getClientOrigins());

app.use(skipCorsForGames(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: 'GET,POST,PUT,DELETE,PATCH,OPTIONS',
  allowedHeaders: 'Content-Type,Authorization',
  maxAge: 86400,
  credentials: true,
})));

app.use(express.json());
app.use(cookieParser());
app.use(requestLogger);

app.use(createChessRouter()); // chess play: 200 req/min (games/chess/chess.limiter.js)
app.use(createMinigamesRouter()); // tic-tac-toe / connect four / rock-paper-scissors: 200 req/min

// Route-specific limiters must be mounted before the global limiter so each
// group gets exactly one policy instead of an unintended double limit.
app.use('/api/messages/upload-signature', uploadLimiter);
app.use('/api/messages/file-upload-signature', uploadLimiter);
app.use('/api/messages', messagingLimiter, messageRoutes); // messaging: 100 req/min
app.use('/api/admin', adminLimiter, adminRoutes); // admin analytics: 60 req/min
app.use('/api/auth', authLimiter, authRoutes); // login/signup: 20 req/5min

app.use(globalLimiter); // all remaining endpoints: 200 req/15min

app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/reports', reportRoutes);
app.get('/health', (_, res) => res.status(200).json({ ok: true }));

const MAX_PORT_RETRIES = 5;
let currentPort = Number(process.env.PORT) || 3001;
let portRetries = 0;

// Register before listen() so socket errors are never uncaught.
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && portRetries < MAX_PORT_RETRIES) {
    portRetries += 1;
    currentPort += 1;
    console.warn(`[backend] port in use, retrying on ${currentPort} (${portRetries}/${MAX_PORT_RETRIES})`);
    server.listen(currentPort);
    return;
  }
  console.error('[backend] server failed:', error);
  process.exitCode = 1;
});

async function main() {
  assertRequiredEnv(['JWT_SECRET']);
  await connectDB();

  try {
    const { default: User } = await import('./models/user.model.js');
    const { default: Guest } = await import('./models/guest.model.js');

    const [users, guests] = await Promise.all([
      User.find({}, 'username').lean(),
      Guest.find({}, 'username').lean(),
    ]);

    const usernames = [...users.map((u) => u.username), ...guests.map((g) => g.username)];
    await bloomFilter.seed(usernames);
    console.log(`Bloom filter seeded with ${users.length} users + ${guests.length} guests`);
  } catch (err) {
    console.error('Failed to seed Bloom filter:', err);
  }

  const io = setupSocket(server);
  app.set('io', io);
  setupChessSocket(io);
  setupMinigamesSocket(io);

  server.listen(currentPort, () => console.log(`Server running on port ${currentPort}`));
}

main().catch((err) => {
  console.error('[backend] fatal startup error:', err);
  process.exit(1);
});
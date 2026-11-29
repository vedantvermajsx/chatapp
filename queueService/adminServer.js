import crypto from 'crypto';
import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import rateLimit from 'express-rate-limit';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

function isLoopbackIp(ip = '') {
  return /^(::1|127\.|::ffff:127\.)/.test(String(ip));
}

export function createAdminServer({ port, getStats }) {
  const app = express();
  // Local dev binds to loopback. Production binds all interfaces so platform
  // health checks work, but admin endpoints below remain gated.
  const host = process.env.ADMIN_HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  const adminToken = process.env.ADMIN_TOKEN || '';

  const adminLimiter = rateLimit({
    windowMs: parseInt(process.env.ADMIN_RATE_LIMIT_WINDOW_MS, 10) || 60 * 1000,
    max: parseInt(process.env.ADMIN_RATE_LIMIT_MAX, 10) || 60,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ message: 'Too many requests to admin server.' });
    },
  });
  app.use(adminLimiter);

  // Admin endpoints are private. With ADMIN_TOKEN set, require it from every
  // client; without it, restrict to loopback callers only.
  const isAdminRequestAllowed = (req) => {
    if (adminToken) {
      const header = req.headers?.authorization;
      const provided = typeof header === 'string' && /^Bearer\s+/i.test(header)
        ? header.replace(/^Bearer\s+/i, '').trim()
        : req.headers?.['x-admin-token'];
      const expected = Buffer.from(adminToken);
      const actual = Buffer.from(String(provided || ''));
      return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    }
    return LOOPBACK_HOSTS.has(host) || isLoopbackIp(req.ip || req.socket?.remoteAddress);
  };

  const requireAdmin = (req, res, next) => {
    if (!isAdminRequestAllowed(req)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };

  const server = http.createServer(app);

  server.on('connection', (socket) => {
    socket.setNoDelay(true);
  });

  const wss = new WebSocketServer({
    server,
    path: '/ws',
    verifyClient: (info, done) => done(isAdminRequestAllowed(info.req), 403, 'Forbidden'),
  });

  wss.on('connection', (ws) => {
    console.log('[QueueService] admin WS client connected');

    ws.on('close', () => {
      console.log('[QueueService] admin WS client disconnected');
    });
  });

  app.get('/stats', requireAdmin, (_req, res) => {
    res.json({
      service: 'QueueService',
      ...getStats(),
    });
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  });

  server.listen(port, host, () => {
    console.log(`[QueueService] admin server running on ${host}:${port}`);
  });

  return server;
}

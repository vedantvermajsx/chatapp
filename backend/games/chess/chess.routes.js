import express, { Router } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createChessLimiter } from './chess.limiter.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');


const allowEmbedding = (req, res, next) => {
  res.removeHeader('X-Frame-Options');
  res.setHeader('Content-Security-Policy', 'frame-ancestors *');
  next();
};

export const createChessRouter = () => {
  const router = Router();
  const limiter = createChessLimiter();
  const cacheAge = process.env.NODE_ENV === 'production' ? '5m' : 0;

  router.get('/start-chess', allowEmbedding, limiter, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  router.use(
    '/games/chess',
    allowEmbedding,
    limiter,
    express.static(PUBLIC_DIR, { index: false, maxAge: cacheAge })
  );

  return router;
};

import express, { Router } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createMinigamesLimiter } from './minigames.limiter.js';
import { GAME_LIST } from './engines/index.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');


const allowEmbedding = (req, res, next) => {
  res.removeHeader('X-Frame-Options');
  res.setHeader('Content-Security-Policy', 'frame-ancestors *');
  next();
};

export const createMinigamesRouter = () => {
  const router = Router();
  const limiter = createMinigamesLimiter();
  const cacheAge = process.env.NODE_ENV === 'production' ? '5m' : 0;

  // /start-minigame?game=tictactoe|connect4|rps&embed=1[&name=..][&join=1234][&action=create][&rounds=3|5]
  router.get('/start-minigame', allowEmbedding, limiter, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  router.get('/games/minigames/games.json', allowEmbedding, limiter, (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.json(GAME_LIST);
  });

  router.use(
    '/games/minigames',
    allowEmbedding,
    limiter,
    express.static(PUBLIC_DIR, { index: false, maxAge: cacheAge })
  );

  return router;
};

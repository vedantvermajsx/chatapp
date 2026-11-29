import jwt from 'jsonwebtoken';
import { env } from './env.js';

export const signToken = (payload, isGuest) =>
  jwt.sign(payload, env.jwtSecret, { expiresIn: isGuest ? '24h' : '7d' });

export const signTokenWithExpiry = (payload, exp) =>
  jwt.sign({ ...payload, exp }, env.jwtSecret);
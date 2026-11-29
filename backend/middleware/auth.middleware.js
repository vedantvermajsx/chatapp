import jwt from 'jsonwebtoken';
import { env } from '../utils/env.js';

const BEARER = /^Bearer\s+(.+)$/i;

export const authenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.token;

    if (!token) {
      const header = req.headers?.authorization;
      const match = typeof header === 'string' ? BEARER.exec(header.trim()) : null;
      if (match) token = match[1].trim();
    }

    if (!token) {
      res.clearCookie('token');
      return res.status(401).json({ message: 'No token provided' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      const expired = err?.name === 'TokenExpiredError';
      // 498 is kept for backwards compatibility with clients that clear their
      // stored token on this status.
      return res.status(498).json({
        message: expired ? 'Token expired' : 'Invalid token',
        code: expired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
      });
    }

    const idStr = String(decoded._id);

    req.user = {
      _id: idStr,
      username: decoded.username,
      avatar: decoded.avatar,
      gender: decoded.gender,
      role: decoded.role || 'user',
      isGuest: decoded.role === 'guest',
      isOnline: decoded.isOnline,
      lastSeen: decoded.lastSeen,
      exp: decoded.exp,
    };
    next();
  } catch (err) {
    console.error('[authenticate] unexpected error:', err.message);
    return res.status(500).json({ message: 'Authentication failed' });
  }
};

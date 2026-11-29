import { authenticate } from './auth.middleware.js';

export const socketAuthMiddleware = (socket, next) => {
  // Accept either the raw token or a "Bearer <token>" value, then normalize to
  // the raw token before handing it to the shared auth middleware.
  const stripBearer = (value) => {
    if (typeof value !== 'string') return null;
    const match = /^Bearer\s+(.+)$/i.exec(value.trim());
    return (match ? match[1] : value).trim() || null;
  };

  let token = stripBearer(socket.handshake.auth?.token);
  
  const authHeader = socket.handshake.headers?.authorization;
  if (!token && authHeader) {
    token = stripBearer(authHeader);
  }

  if (!token && socket.handshake.headers?.cookie) {
    const cookies = socket.handshake.headers.cookie.split(';').reduce((acc, current) => {
      const [name, ...value] = current.trim().split('=');
      acc[name] = value.join('=');
      return acc;
    }, {});
    token = stripBearer(cookies.token) || token;
  }

  const req = {
    cookies: { token },
    headers: { authorization: token ? `Bearer ${token}` : '' }
  };

  const res = {
    clearCookie: () => {},
    status: (code) => ({
      json: (data) => next(new Error(`Authentication error: ${data.message || code}`))
    })
  };

  authenticate(req, res, (err) => {
    if (err) {
      return next(err);
    }
    
    if (req.user) {
      socket.user = req.user;
      next();
    } else {
      next(new Error('Authentication error: Could not attach user to socket'));
    }
  });
};

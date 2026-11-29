import crypto from 'crypto';

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;
const REPLAY_TTL_MS = TIMESTAMP_TOLERANCE_MS + 60 * 1000;
const MAX_REPLAY_ENTRIES = 10000;

const seenNonces = new Map();

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function isReplay(serviceId, nonce) {
  const now = Date.now();
  if (seenNonces.size > MAX_REPLAY_ENTRIES) {
    for (const [key, expiresAt] of seenNonces) {
      if (expiresAt <= now) seenNonces.delete(key);
    }
  }

  const key = `${serviceId}:${nonce}`;
  const expiresAt = seenNonces.get(key);
  if (expiresAt && expiresAt > now) return true;

  seenNonces.set(key, now + REPLAY_TTL_MS);
  return false;
}

export function hmacAuth(req, res, next) {
  if (req.path === '/health') return next();

  const HMAC_SECRET = process.env.HMAC_SECRET;
  if (!HMAC_SECRET) {
    console.error('[CacheService] HMAC_SECRET is not configured — refusing request');
    return res.status(503).json({ message: 'Service misconfigured' });
  }

  const serviceId = req.headers['x-service-id'];
  const timestamp = req.headers['x-timestamp'];
  const nonce = req.headers['x-nonce'];
  const signature = req.headers['x-signature'];

  if (!serviceId || !timestamp || !nonce || !signature) {
    return res.status(401).json({ message: 'Unauthorized: missing HMAC headers' });
  }

  const requestTime = parseInt(timestamp, 10);
  if (Number.isNaN(requestTime) || Math.abs(Date.now() - requestTime) > TIMESTAMP_TOLERANCE_MS) {
    return res.status(401).json({ message: 'Unauthorized: stale or invalid timestamp' });
  }

  const rawBody = req.rawBody || '';
  const bodyHash = sha256(rawBody);
  const urlPath = req.originalUrl.split('?')[0];
  const signingString = `${req.method}\n${urlPath}\n${timestamp}\n${nonce}\n${bodyHash}`;

  const expected = crypto
    .createHmac('sha256', HMAC_SECRET)
    .update(signingString, 'utf8')
    .digest('hex');

  try {
    const expectedBuf = Buffer.from(expected, 'hex');
    const providedBuf = Buffer.from(signature, 'hex');

    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      console.warn(`[CacheService] HMAC mismatch from service="${serviceId}" path="${urlPath}"`);
      return res.status(401).json({ message: 'Unauthorized: invalid signature' });
    }
  } catch {
    return res.status(401).json({ message: 'Unauthorized: malformed signature' });
  }

  if (isReplay(String(serviceId), String(nonce))) {
    return res.status(401).json({ message: 'Unauthorized: replayed request' });
  }

  next();
}

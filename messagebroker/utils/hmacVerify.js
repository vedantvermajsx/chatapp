import crypto from 'crypto';

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;
const REPLAY_TTL_MS = TIMESTAMP_TOLERANCE_MS + 60 * 1000;
const MAX_REPLAY_ENTRIES = 10000;

const seenNonces = new Map();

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

export function verifyWsMessage(msgObj) {
  const HMAC_SECRET = process.env.HMAC_SECRET;
  if (!HMAC_SECRET) {
    return { valid: false, reason: 'HMAC_SECRET not configured on broker' };
  }

  const { serviceId, timestamp, nonce, signature, type, channel, payload } = msgObj;

  if (!serviceId || !timestamp || !nonce || !signature) {
    return { valid: false, reason: 'Missing HMAC fields' };
  }

  const reqTime = parseInt(timestamp, 10);
  if (Number.isNaN(reqTime) || Math.abs(Date.now() - reqTime) > TIMESTAMP_TOLERANCE_MS) {
    return { valid: false, reason: 'Stale timestamp (replay protection)' };
  }

  const payloadStr = payload !== undefined ? JSON.stringify(payload) : '';
  const signingString = `${type}\n${channel || ''}\n${timestamp}\n${nonce}\n${payloadStr}`;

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
      return { valid: false, reason: 'Invalid signature' };
    }
  } catch {
    return { valid: false, reason: 'Malformed signature' };
  }

  if (isReplay(String(serviceId), String(nonce))) {
    return { valid: false, reason: 'Replayed message nonce' };
  }

  return { valid: true };
}

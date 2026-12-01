const first = (...names) => {
  for (const name of names) {
    const value = process.env[name];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
};

/**
 * Central place for backend configuration.
 *
 * Canonical names are MONGO_URI / CACHE_SERVICE_ROOT_URL / MESSAGE_BROKER_URL.
 * The older documented names are accepted as aliases so existing deployments
 * keep working while docs and .env.example converge on one set.
 */
export const env = {
  get mongoUri() {
    return first('MONGO_URI', 'MONGODB_URI') || 'mongodb://localhost:27017/chatnow';
  },
  get cacheServiceUrl() {
    return first('CACHE_SERVICE_ROOT_URL', 'CACHE_SERVICE_URL') || 'http://localhost:3000';
  },
  get brokerUrl() {
    return first('MESSAGE_BROKER_URL', 'BROKER_URL') || 'ws://localhost:4000';
  },
  get jwtSecret() {
    const secret = first('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET is required');
    return secret;
  },
  /**
   * Secret behind invite-key hashing. Lives in the backend only: the cache
   * service stores hashes but cannot hash or reverse them, so a cache dump
   * reveals nothing usable.
   */
  get inviteKeySecret() {
    const secret = first('INVITE_KEY_SECRET');
    if (secret) return secret;
    if (process.env.NODE_ENV === 'production') {
      throw new Error('INVITE_KEY_SECRET is required in production');
    }
    // Local/dev only. Deterministic so a dev restart doesn't invalidate the key
    // the admin is looking at.
    return 'dev-fallback-invite-key-secret-change-me';
  },
  get inviteKeyTtlSeconds() {
    const parsed = parseInt(process.env.INVITE_KEY_TTL_SECONDS, 10);
    return Number.isFinite(parsed) && parsed > 0 ? Math.max(60, parsed) : 30 * 60;
  },
};

export function assertRequiredEnv(names) {
  const missing = names.filter((name) => !process.env[name] || !String(process.env[name]).trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

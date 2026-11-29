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
};

export function assertRequiredEnv(names) {
  const missing = names.filter((name) => !process.env[name] || !String(process.env[name]).trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { env, assertRequiredEnv } from '../utils/env.js';

const withEnv = (values, fn) => {
  const saved = {};
  for (const key of Object.keys(values)) saved[key] = process.env[key];
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    return fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test('mongoUri prefers canonical name, accepts legacy name, has a default', () => {
  withEnv({ MONGO_URI: undefined, MONGODB_URI: undefined }, () => {
    assert.equal(env.mongoUri, 'mongodb://localhost:27017/chatnow');
  });
  withEnv({ MONGO_URI: undefined, MONGODB_URI: 'mongodb://legacy' }, () => {
    assert.equal(env.mongoUri, 'mongodb://legacy');
  });
  withEnv({ MONGO_URI: 'mongodb://canonical', MONGODB_URI: 'mongodb://legacy' }, () => {
    assert.equal(env.mongoUri, 'mongodb://canonical');
  });
});

test('cacheServiceUrl and brokerUrl accept legacy names', () => {
  withEnv({ CACHE_SERVICE_ROOT_URL: undefined, CACHE_SERVICE_URL: 'http://cache:3000' }, () => {
    assert.equal(env.cacheServiceUrl, 'http://cache:3000');
  });
  withEnv({ MESSAGE_BROKER_URL: undefined, BROKER_URL: 'ws://broker:4000' }, () => {
    assert.equal(env.brokerUrl, 'ws://broker:4000');
  });
});

test('jwtSecret is required and assertRequiredEnv reports missing variables', () => {
  withEnv({ JWT_SECRET: undefined }, () => {
    assert.throws(() => env.jwtSecret, /JWT_SECRET is required/);
    assert.throws(() => assertRequiredEnv(['JWT_SECRET', 'MISSING_TEST_VAR']), /JWT_SECRET/);
  });
  withEnv({ JWT_SECRET: 'secret' }, () => {
    assert.equal(env.jwtSecret, 'secret');
  });
});

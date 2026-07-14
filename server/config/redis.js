const { createClient } = require('redis');

let client = null;
let redisConnected = false;

const connectRedis = async () => {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    client = createClient({ url: redisUrl });

    // Only log errors once
    let redisErrorLogged = false;
    client.on('error', (err) => {
      if (!redisErrorLogged && !redisConnected) {
        console.warn('⚠️  Redis unavailable — running without cache:', err.message);
        redisErrorLogged = true;
      }
    });

    await client.connect();
    redisConnected = true;
    console.log('✅ Redis connected');
  } catch (error) {
    console.warn('⚠️  Redis unavailable — running without cache:', error.message);
    client = null;
  }
};

// Safe wrappers — app works even without Redis
const redisGet = async (key) => {
  try { return client ? await client.get(key) : null; } catch { return null; }
};

const redisSet = async (key, value, options = {}) => {
  try {
    if (!client) return;
    if (options.EX) await client.setEx(key, options.EX, String(value));
    else await client.set(key, String(value));
  } catch {}
};

const redisDel = async (key) => {
  try { if (client) await client.del(key); } catch {}
};

const redisKeys = async (pattern) => {
  try { return client ? await client.keys(pattern) : []; } catch { return []; }
};

// Export as function (for default import)
module.exports = connectRedis;

// Attach helpers to the function
connectRedis.get = redisGet;
connectRedis.set = redisSet;
connectRedis.del = redisDel;
connectRedis.keys = redisKeys;

// Also export as named exports
module.exports.redisGet = redisGet;
module.exports.redisSet = redisSet;
module.exports.redisDel = redisDel;
module.exports.redisKeys = redisKeys;
const NodeCache = require('node-cache');

const HUBS_CACHE_KEY = 'hubs:all';
const HUBS_CACHE_TTL = 60;

// Shared in-memory cache instance with 60-second default TTL
const cache = new NodeCache({ stdTTL: HUBS_CACHE_TTL });

module.exports = {
  cache,
  HUBS_CACHE_KEY,
  HUBS_CACHE_TTL,
};

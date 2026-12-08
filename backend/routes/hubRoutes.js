const express = require('express');
const { cache, HUBS_CACHE_KEY, HUBS_CACHE_TTL } = require('../config/cache');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const Hub = require('../models/Hub');

const router = express.Router();

// GET /api/v1/hubs (Public, cached for 60s)
router.get('/', async (_req, res, next) => {
  try {
    const cachedHubs = cache.get(HUBS_CACHE_KEY);

    if (cachedHubs !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        hubs: cachedHubs,
      });
    }

    const hubs = await Hub.find().sort({ name: 1 }).lean();
    cache.set(HUBS_CACHE_KEY, hubs, HUBS_CACHE_TTL);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      hubs,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/v1/hubs/:id (Agent only, invalidates cache on success)
router.patch('/:id', authGuard, authorize('agent'), async (req, res, next) => {
  try {
    const hub = await Hub.findById(req.params.id);

    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.',
      });
    }

    hub.isOperational = !hub.isOperational;
    await hub.save();

    // Only invalidate cache after save succeeds
    cache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      hub,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

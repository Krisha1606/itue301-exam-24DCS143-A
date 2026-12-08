const crypto = require('crypto');
const express = require('express');
const parcelEvents = require('../events/parcelEvents');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');

const router = express.Router();

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

function generateTrackingId() {
  const timestamp = Date.now();
  const randomDigits = crypto.randomInt(1000, 10000);
  return `SP${timestamp}${randomDigits}`;
}

// POST /api/v1/parcels (Customer only)
router.post(
  '/',
  authGuard,
  authorize('customer'),
  validateParcel,
  async (req, res, next) => {
    try {
      const { originHubId, destinationCity, weightKg, serviceType } = req.body;

      const hub = await Hub.findById(originHubId);
      if (!hub) {
        return res.status(400).json({
          success: false,
          message: 'Selected origin hub does not exist.',
        });
      }

      if (!hub.isOperational) {
        return res.status(400).json({
          success: false,
          message: 'Selected origin hub is currently not operational.',
        });
      }

      // Compute authoritative charge on the server; ignore any client-supplied charge
      const baseCharge = 50 + 20 * weightKg;
      const charge =
        serviceType === 'express'
          ? Math.round(baseCharge * 1.5)
          : Math.round(baseCharge);

      const parcelData = {
        customerId: req.user.id,
        originHubId: hub._id,
        destinationCity: destinationCity.trim(),
        weightKg,
        serviceType,
        charge,
        status: 'booked',
      };

      let parcel;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          parcel = await Parcel.create({
            ...parcelData,
            trackingId: generateTrackingId(),
          });
          break;
        } catch (createError) {
          const isDuplicateTrackingId =
            createError.code === 11000 &&
            createError.keyPattern &&
            createError.keyPattern.trackingId;
          if (!isDuplicateTrackingId || attempt === 2) {
            throw createError;
          }
        }
      }

      try {
        const customer = await Customer.findById(req.user.id)
          .select('email')
          .lean();

        if (customer?.email) {
          parcelEvents.emit('parcel-booked', {
            trackingId: parcel.trackingId,
            destinationCity: parcel.destinationCity,
            customerEmail: customer.email,
          });
        }
      } catch (notifyError) {
        console.error('[NOTIFY] emit error:', notifyError.message);
      }

      return res.status(201).json({
        success: true,
        trackingId: parcel.trackingId,
        parcel,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET /api/v1/parcels (Agent only)
router.get('/', authGuard, authorize('agent'), async (_req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email');

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/v1/parcels/my (Customer only)
router.get('/my', authGuard, authorize('customer'), async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/v1/parcels/:id/cancel (Owner only)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own parcels.',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only parcels with status "booked" can be cancelled.',
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/v1/parcels/:id/status (Agent only)
router.patch(
  '/:id/status',
  authGuard,
  authorize('agent'),
  async (req, res, next) => {
    try {
      const { status } = req.body || {};
      const parcel = await Parcel.findById(req.params.id);

      if (!parcel) {
        return res.status(404).json({
          success: false,
          message: 'Parcel not found.',
        });
      }

      const currentIndex = FLOW.indexOf(parcel.status);
      const newIndex = FLOW.indexOf(status);

      if (currentIndex === -1 || currentIndex === FLOW.length - 1) {
        return res.status(400).json({
          success: false,
          message: `Parcel with status "${parcel.status}" cannot be moved forward.`,
        });
      }

      if (newIndex === -1 || newIndex !== currentIndex + 1) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from "${parcel.status}" to "${status}". Next allowed status is "${FLOW[currentIndex + 1]}".`,
        });
      }

      parcel.status = status;
      await parcel.save();

      return res.status(200).json({
        success: true,
        parcel,
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;

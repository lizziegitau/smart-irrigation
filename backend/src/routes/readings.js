const express = require('express');
const Reading = require('../models/Reading');
const { badRequest, notFound } = require('../utils/httpError');
const { updatePumpLog } = require('../services/pumpLog');

const router = express.Router();

// POST /api/readings - save a new reading from the ESP32 / simulator
router.post('/', async (req, res) => {
  const reading = await Reading.create(req.body ?? {});
  await updatePumpLog(reading);
  res.status(201).json(reading);
});

// GET /api/readings/latest - the newest reading
router.get('/latest', async (req, res) => {
  const reading = await Reading.findOne().sort({ createdAt: -1 }).lean();

  if (!reading) {
    throw notFound('No readings yet');
  }

  res.json(reading);
});

// GET /api/readings?hours=24 - reading history, downsampled to at most 500 points
const MAX_POINTS = 500;

router.get('/', async (req, res) => {
  const hours = req.query.hours === undefined ? 24 : Number(req.query.hours);

  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    throw badRequest('hours must be a whole number between 1 and 168');
  }

  const windowMs = hours * 60 * 60 * 1000;
  const since = new Date(Date.now() - windowMs);

  // Split the window into at most MAX_POINTS equal time slots ("buckets")
  const bucketMs = Math.ceil(windowMs / MAX_POINTS);

  const points = await Reading.aggregate([
    // Only readings inside the window
    { $match: { createdAt: { $gte: since } } },
    {
      // Put each reading in its time slot and average each slot
      $group: {
        _id: {
          $min: [
            {
              $floor: {
                $divide: [{ $subtract: ['$createdAt', since] }, bucketMs],
              },
            },
            MAX_POINTS - 1,
          ],
        },
        createdAt: { $min: '$createdAt' },
        soilMoisture: { $avg: '$soilMoisture' },
        temperature: { $avg: '$temperature' },
        humidity: { $avg: '$humidity' },
      },
    },
    // Oldest first
    { $sort: { createdAt: 1 } },
    {
      // Final shape of each point, with rounded values
      $project: {
        _id: 0,
        createdAt: 1,
        soilMoisture: { $round: ['$soilMoisture', 0] },
        temperature: { $round: ['$temperature', 1] },
        humidity: { $round: ['$humidity', 0] },
      },
    },
  ]);

  res.json(points);
});

module.exports = router;

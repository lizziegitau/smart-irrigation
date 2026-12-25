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

// GET /api/readings?hours=24 - reading history, oldest first
router.get('/', async (req, res) => {
  const hours = req.query.hours === undefined ? 24 : Number(req.query.hours);

  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    throw badRequest('hours must be a whole number between 1 and 168');
  }

  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const readings = await Reading.find({ createdAt: { $gte: since } })
    .sort({ createdAt: 1 })
    .lean();

  res.json(readings);
});

module.exports = router;

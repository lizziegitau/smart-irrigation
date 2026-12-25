const express = require('express');
const PumpEvent = require('../models/PumpEvent');
const { badRequest } = require('../utils/httpError');

const router = express.Router();

// GET /api/pump-events?limit=20 - the most recent pump runs, newest first
router.get('/', async (req, res) => {
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw badRequest('limit must be a whole number between 1 and 100');
  }

  const events = await PumpEvent.find().sort({ startedAt: -1 }).limit(limit).lean();
  res.json(events);
});

module.exports = router;

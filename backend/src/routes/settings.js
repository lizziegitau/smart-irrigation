const express = require('express');
const Settings = require('../models/Settings');
const { badRequest } = require('../utils/httpError');

const router = express.Router();

// The only fields a client is allowed to change
const ALLOWED_FIELDS = ['mode', 'manualPump', 'moistureMin', 'moistureMax'];

// true if value is a real number from 0 to 100
function isPercent(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
}

// GET /api/settings
async function getSettings(req, res) {
  const settings = await Settings.getSingleton();
  res.json(settings);
}

// PUT /api/settings: changes any of the 4 fields
async function updateSettings(req, res) {
  const body = req.body ?? {};

  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.includes(key)) {
      throw badRequest('Unknown field: ' + key);
    }
  }

  if (Object.keys(body).length === 0) {
    throw badRequest('No settings provided');
  }

  if (body.mode !== undefined && body.mode !== 'auto' && body.mode !== 'manual') {
    throw badRequest("mode must be 'auto' or 'manual'");
  }

  if (body.manualPump !== undefined && typeof body.manualPump !== 'boolean') {
    throw badRequest('manualPump must be true or false');
  }

  if (body.moistureMin !== undefined && !isPercent(body.moistureMin)) {
    throw badRequest('moistureMin must be a number between 0 and 100');
  }

  if (body.moistureMax !== undefined && !isPercent(body.moistureMax)) {
    throw badRequest('moistureMax must be a number between 0 and 100');
  }

  const settings = await Settings.getSingleton();

  const newMin = body.moistureMin ?? settings.moistureMin;
  const newMax = body.moistureMax ?? settings.moistureMax;
  if (newMin >= newMax) {
    throw badRequest('moistureMin must be lower than moistureMax');
  }

  Object.assign(settings, body);
  await settings.save();
  res.json(settings);
}

router.get('/', getSettings);
router.put('/', updateSettings);

module.exports = router;

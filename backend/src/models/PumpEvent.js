const mongoose = require('mongoose');

// One document per pump run: when it started, when it stopped, how long, and why.
// endedAt: null means the pump is still running (an "open" event).
const pumpEventSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    durationSec: { type: Number, default: null },
    trigger: { type: String, required: true, enum: ['auto', 'manual'] },
  },
  // No timestamps: startedAt and endedAt already are the times that matter
  { versionKey: false }
);

// For finding a device's open event (services/pumpLog.js)
pumpEventSchema.index({ deviceId: 1, endedAt: 1 });
// For listing the newest runs first (GET /api/pump-events)
pumpEventSchema.index({ startedAt: -1 });

// At most ONE open event per device, enforced by MongoDB itself.
// "Partial" = the rule only applies to documents matching the filter (endedAt is null),
// so a device can have any number of closed events but never two running at once.
// If two readings try to start an event at the same moment, the second create fails
// with a duplicate-key error (11000), which pumpLog.js treats as "already running".
pumpEventSchema.index(
  { deviceId: 1 },
  { unique: true, partialFilterExpression: { endedAt: { $type: 'null' } } }
);

module.exports = mongoose.model('PumpEvent', pumpEventSchema);

const PumpEvent = require('../models/PumpEvent');
const Settings = require('../models/Settings');

// Keeps the pump log in step with the readings. Called once for every new reading.
//
// Each reading says whether the pump is on. We compare that with the device's
// "open" event (endedAt: null = a run that hasn't finished yet):
//
//   Reading says   | Open event? | Action
//   pumpOn: true   | no          | START a new event
//   pumpOn: true   | yes         | nothing (still running)
//   pumpOn: false  | yes         | CLOSE it (endedAt + durationSec)
//   pumpOn: false  | no          | nothing (still off)
//
// This function never throws. The reading is already saved when it runs, so a
// pump-log problem must not turn the device's POST into a 500. A missed update fixes
// itself: the next reading (3-10 s later) checks the table above again from scratch.
async function updatePumpLog(reading) {
  try {
    const openEvent = await PumpEvent.findOne({ deviceId: reading.deviceId, endedAt: null });

    if (reading.pumpOn && !openEvent) {
      await startEvent(reading);
    } else if (!reading.pumpOn && openEvent) {
      openEvent.endedAt = reading.createdAt;
      // Subtracting two Dates gives milliseconds
      openEvent.durationSec = Math.round((openEvent.endedAt - openEvent.startedAt) / 1000);
      await openEvent.save();
    }
    // The other two rows of the table: nothing to do
  } catch (err) {
    console.error('Pump log update failed:', err.message);
  }
}

// START: record which mode (auto/manual) was active when the pump switched on
async function startEvent(reading) {
  const settings = await Settings.getSingleton();
  try {
    await PumpEvent.create({
      deviceId: reading.deviceId,
      startedAt: reading.createdAt,
      trigger: settings.mode,
    });
  } catch (err) {
    // 11000 = duplicate key: the "one open event per device" index says another
    // reading started this run a moment ago, so there's nothing left to do
    if (err.code !== 11000) throw err;
  }
}

module.exports = { updatePumpLog };

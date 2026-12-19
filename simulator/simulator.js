/**
 * ESP32 simulator - pretends to be the real device so the backend and the dashboard
 * can be built and demoed without hardware.
 *
 * Every tick it does the same four things the real ESP32 will do, in the same order:
 *   1. read the settings from the server
 *   2. decide whether the pump should be on
 *   3. move the fake world forward (soil, tank, temperature, humidity)
 *   4. post a reading saying what happened
 *
 * Run:   cd simulator  ->  node simulator.js
 * Test:  node simulator.js --test   (checks decidePump against the table in issue #6)
 * Stop:  Ctrl + C
 */

// ---------------------------------------------------------------------------
// 1. Config
// ---------------------------------------------------------------------------

const API_URL = 'http://127.0.0.1:4000/api';
const DEVICE_ID = 'node-01';
const TICK_MS = 3000; // the real ESP32 uses 10000; faster here so demos don't drag
const OFFLINE = false; // true = don't call the backend (for working before #4/#5 are merged)
const DEFAULT_SETTINGS = { mode: 'auto', manualPump: false, moistureMin: 35, moistureMax: 60 };

// ---------------------------------------------------------------------------
// 2. The fake world
// ---------------------------------------------------------------------------

// Everything the simulated farm knows about itself. The real device reads most of
// this from sensors; here we invent it and move it on a bit every tick.
const state = {
  soilMoisture: 50, // %
  temperature: 24, // °C
  humidity: 60, // %
  tankPercent: 100, // hidden - the real sensor only says OK/LOW
  lowTicks: 0, // how many ticks the tank has been LOW
  pumpOn: false,
};

// ---------------------------------------------------------------------------
// 3. Sensors and decisions
// ---------------------------------------------------------------------------

// The real water-level sensor is a float switch: it can only say OK or LOW, never a
// percentage. tankPercent exists inside the simulation only, so this function is what
// turns our hidden number into what the hardware would actually report.
function waterLevel(state) {
  return state.tankPercent < 20 ? 'LOW' : 'OK';
}

// Decides whether the pump should be ON for this tick.
//
// PURE FUNCTION: it reads state and settings, returns true or false, and changes
// nothing. No fetch, no console.log, no writing to state. That is what makes it
// testable with a table of cases and portable to C++ for the real firmware (Phase 5).
//
// The order of these rules IS the safety policy. Do not reorder them.
function decidePump(state, settings) {
  // 1. Never run the pump dry. This beats every mode, manual included.
  if (waterLevel(state) === 'LOW') return false;

  // 2. Manual mode: the farmer decides and the thresholds are ignored.
  if (settings.mode === 'manual') return settings.manualPump;

  // 3. Auto and too dry -> start watering.
  if (state.soilMoisture < settings.moistureMin) return true;

  // 4. Auto and wet enough -> stop.
  if (state.soilMoisture >= settings.moistureMax) return false;

  // 5. Auto, between the two thresholds -> keep doing whatever we were already doing.
  //    This is the hysteresis. With a single threshold the pump would flicker on and
  //    off every tick around that one value, which would destroy a real relay.
  return state.pumpOn;
}

// ---------------------------------------------------------------------------
// 4. The fake world moves on
// ---------------------------------------------------------------------------

// A random number somewhere between min and max.
function between(min, max) {
  return min + Math.random() * (max - min);
}

// Keeps a number inside a range: clamp(103, 0, 100) -> 100.
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Advances the simulation by one tick. Call it AFTER decidePump, so the world
// reacts to the pump state we have just chosen.
function updateWorld(state) {
  if (state.pumpOn) {
    state.soilMoisture = state.soilMoisture + 4; // watering wets the soil
    state.tankPercent = state.tankPercent - 3; // and costs water from the tank
  } else {
    state.soilMoisture = state.soilMoisture - between(1, 2); // sun and plants dry it out
  }
  state.soilMoisture = Math.round(clamp(state.soilMoisture, 0, 100));
  state.tankPercent = clamp(state.tankPercent, 0, 100);

  // Temperature and humidity drift in small steps instead of jumping around, which is
  // what real weather does. Temperature keeps one decimal, humidity is a whole number.
  const drifted = clamp(state.temperature + between(-0.3, 0.3), 18, 35);
  state.temperature = Math.round(drifted * 10) / 10;
  state.humidity = Math.round(clamp(state.humidity + between(-1, 1), 40, 80));

  // Refill: once the level has been LOW for 10 ticks, someone tops the tank up.
  if (waterLevel(state) === 'LOW') {
    state.lowTicks = state.lowTicks + 1;
    if (state.lowTicks >= 10) {
      state.tankPercent = 100;
      state.lowTicks = 0;
      console.log('Tank refilled');
    }
  }
}

// The exact JSON the real ESP32 posts - nothing more, nothing less (contract in #1).
// tankPercent and lowTicks stay behind, because no real sensor could report them.
function buildReading(state) {
  return {
    deviceId: DEVICE_ID,
    soilMoisture: state.soilMoisture,
    temperature: state.temperature,
    humidity: state.humidity,
    waterLevel: waterLevel(state),
    pumpOn: state.pumpOn,
  };
}

// ---------------------------------------------------------------------------
// 5. Talking to the backend
// ---------------------------------------------------------------------------

// The newest settings the server has given us. If a later request fails we keep
// using these rather than dropping back to the defaults, because a real device
// should carry on irrigating with the most recent instructions it received.
let lastSettings = DEFAULT_SETTINGS;

// GET /settings. Never throws: on any failure it warns and hands back the last
// settings that worked, so a network problem can't stop the device.
async function getSettings() {
  if (OFFLINE) return DEFAULT_SETTINGS;

  try {
    const res = await fetch(API_URL + '/settings');
    const body = await res.json();

    if (!res.ok) {
      console.warn('Settings refused by the server:', body.error || res.status);
      return lastSettings;
    }

    lastSettings = body;
    return body;
  } catch (err) {
    console.warn('Backend not reachable - using the last known settings');
    return lastSettings;
  }
}

// POST /readings. Also never throws - a reading we fail to save is not worth
// crashing a field device for.
async function postReading(reading) {
  if (OFFLINE) return;

  try {
    const res = await fetch(API_URL + '/readings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reading),
    });

    if (!res.ok) {
      const body = await res.json();
      console.warn('Reading rejected by the server:', body.error || res.status);
    }
  } catch (err) {
    console.warn('Backend not reachable - this reading was not saved');
  }
}

// ---------------------------------------------------------------------------
// 6. One tick
// ---------------------------------------------------------------------------

// 10:42:03, for the log line.
function clockTime() {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

// Describes the current settings for the log, e.g. "auto (35-60)".
function describeMode(settings) {
  if (settings.mode === 'manual') {
    return 'manual (farmer wants it ' + (settings.manualPump ? 'ON' : 'OFF') + ')';
  }
  return 'auto (' + settings.moistureMin + '-' + settings.moistureMax + ')';
}

// One pass of the device loop: read settings -> decide -> act -> report.
// The whole body sits in try/catch because an unhandled rejection inside
// setInterval would kill the process, and a field device must never stop.
async function tick() {
  try {
    const settings = await getSettings();

    state.pumpOn = decidePump(state, settings);
    updateWorld(state);

    const reading = buildReading(state);
    await postReading(reading);

    console.log(
      '[' +
        clockTime() +
        '] soil ' +
        reading.soilMoisture +
        '% | temp ' +
        reading.temperature +
        '°C | hum ' +
        reading.humidity +
        '% | tank ' +
        reading.waterLevel +
        ' | pump ' +
        (reading.pumpOn ? 'ON ' : 'OFF') +
        ' | mode ' +
        describeMode(settings)
    );
  } catch (err) {
    console.error('Tick failed:', err.message);
  }
}

// ---------------------------------------------------------------------------
// 7. Start
// ---------------------------------------------------------------------------

function start() {
  console.log('--------------------------------------------------------');
  console.log(' ESP32 simulator - device ' + DEVICE_ID);
  console.log(' Backend: ' + API_URL + (OFFLINE ? '   [OFFLINE - nothing is sent]' : ''));
  console.log(' One tick every ' + TICK_MS / 1000 + 's.  Stop with Ctrl + C');
  console.log('--------------------------------------------------------');

  tick(); // report once straight away, then settle into the interval
  setInterval(tick, TICK_MS);
}

// ---------------------------------------------------------------------------
// 8. Self-test for decidePump  (node simulator.js --test)
// ---------------------------------------------------------------------------

// The table from issue #6: a situation, and the pump state it must produce.
const TEST_CASES = [
  { tank: 'LOW', mode: 'auto', manual: false, soil: 10, pumpOn: false, expected: false },
  { tank: 'LOW', mode: 'manual', manual: true, soil: 50, pumpOn: false, expected: false },
  { tank: 'OK', mode: 'manual', manual: true, soil: 80, pumpOn: false, expected: true },
  { tank: 'OK', mode: 'manual', manual: false, soil: 10, pumpOn: true, expected: false },
  { tank: 'OK', mode: 'auto', manual: false, soil: 30, pumpOn: false, expected: true },
  { tank: 'OK', mode: 'auto', manual: false, soil: 60, pumpOn: true, expected: false },
  { tank: 'OK', mode: 'auto', manual: false, soil: 45, pumpOn: true, expected: true },
  { tank: 'OK', mode: 'auto', manual: false, soil: 45, pumpOn: false, expected: false },
];

function runTests() {
  let failed = 0;

  for (const c of TEST_CASES) {
    const testState = {
      tankPercent: c.tank === 'LOW' ? 10 : 100,
      soilMoisture: c.soil,
      pumpOn: c.pumpOn,
    };
    const settings = { mode: c.mode, manualPump: c.manual, moistureMin: 35, moistureMax: 60 };

    const got = decidePump(testState, settings);
    const pass = got === c.expected;
    if (!pass) failed = failed + 1;

    console.log(
      (pass ? 'pass  ' : 'FAIL  ') +
        'tank ' + c.tank.padEnd(3) +
        ' | ' + c.mode.padEnd(6) +
        ' | manualPump ' + String(c.manual).padEnd(5) +
        ' | soil ' + String(c.soil).padEnd(2) +
        ' | pump was ' + String(c.pumpOn).padEnd(5) +
        ' -> ' + got
    );
  }

  console.log('');
  console.log(failed === 0 ? 'All ' + TEST_CASES.length + ' cases pass.' : failed + ' case(s) FAILED.');
  process.exit(failed === 0 ? 0 : 1);
}

if (process.argv.includes('--test')) {
  runTests();
} else {
  start();
}

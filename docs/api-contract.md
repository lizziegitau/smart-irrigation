# API Contract

Smart IoT-Based Irrigation System – Group 3

This document serves as the authoritative source for the backend API. All dependent systems including the firmware, simulator, and dashboard—are built directly against it. Any change to this specification must be made with care, as it defines the contract shared across the entire platform.

## 1. Overview

The system has three parts that talk to one backend. The ESP32 (or the simulator) sends a sensor reading to the backend every 10 seconds. Before each reading it polls the settings to find out the current mode and moisture thresholds, and decides whether the pump should be on. The web dashboard reads the latest reading, the history and the pump log, and lets the farmer edit the settings.

- **Base URL:** `http://127.0.0.1:4000/api`
- **Format:** every request and response body is JSON (`Content-Type: application/json`).
- **Timestamps:** the server adds `createdAt` and `updatedAt` itself. Clients never send them.
- **Error format:** every error (any 4xx or 5xx status) returns the same shape:

```json
{ "error": "message" }
```

## 2. Data models

### Reading

One sensor reading sent by a device.

| Field          | Type    | Rules                                               | Example                      |
| -------------- | ------- | --------------------------------------------------- | ---------------------------- |
| `deviceId`     | string  | required                                            | `"node-01"`                  |
| `soilMoisture` | number  | required, 0–100 (%), already converted on the ESP32 | `42`                         |
| `temperature`  | number  | required, -10 to 60 (°C)                            | `24.5`                       |
| `humidity`     | number  | required, 0–100 (%)                                 | `61`                         |
| `waterLevel`   | string  | required, `"OK"` or `"LOW"`                         | `"OK"`                       |
| `pumpOn`       | boolean | required                                            | `false`                      |
| `createdAt`    | date    | added by the server                                 | `"2026-12-20T10:00:00.000Z"` |
| `updatedAt`    | date    | added by the server                                 | `"2026-12-20T10:00:00.000Z"` |

### Settings

Only **one** settings document exists. The dashboard edits it and the ESP32 polls it.

| Field         | Type    | Rules                                   | Default  |
| ------------- | ------- | --------------------------------------- | -------- |
| `mode`        | string  | `"auto"` or `"manual"`                  | `"auto"` |
| `manualPump`  | boolean | `true` / `false`                        | `false`  |
| `moistureMin` | number  | 0–100, must be lower than `moistureMax` | `35`     |
| `moistureMax` | number  | 0–100                                   | `60`     |

### PumpEvent

One period during which the pump was running. The backend creates these itself; clients never create them.

| Field         | Type             | Rules                                                   | Example                      |
| ------------- | ---------------- | ------------------------------------------------------- | ---------------------------- |
| `deviceId`    | string           | the device whose pump ran                               | `"node-01"`                  |
| `startedAt`   | date             | when `pumpOn` became `true`                             | `"2026-12-20T10:00:00.000Z"` |
| `endedAt`     | date or `null`   | when `pumpOn` became `false`; `null` = still running    | `"2026-12-20T10:01:10.000Z"` |
| `durationSec` | number or `null` | seconds the pump ran; `null` while still running        | `70`                         |
| `trigger`     | string           | `"auto"` or `"manual"` (the mode when the pump started) | `"auto"`                     |

## 3. Endpoints

| Method | Endpoint                    | Purpose                                   |
| ------ | --------------------------- | ----------------------------------------- |
| POST   | `/api/readings`             | ESP32 sends a reading                     |
| GET    | `/api/readings/latest`      | Latest reading                            |
| GET    | `/api/readings?hours=24`    | Reading history (max 500 averaged points) |
| GET    | `/api/settings`             | Current settings                          |
| PUT    | `/api/settings`             | Update settings                           |
| GET    | `/api/pump-events?limit=20` | Pump activity log                         |
| GET    | `/api/health`               | Server health check                       |

### POST /api/readings

**Purpose:** the ESP32 (or simulator) saves a new sensor reading. The backend also updates the pump log if `pumpOn` changed (see section 4).

**Request body:** all six fields are required.

```json
{
  "deviceId": "node-01",
  "soilMoisture": 42,
  "temperature": 24.5,
  "humidity": 61,
  "waterLevel": "OK",
  "pumpOn": false
}
```

**Success: `201 Created`** returns the saved reading.

```json
{
  "_id": "6766a1f2c3b4a5d6e7f80912",
  "deviceId": "node-01",
  "soilMoisture": 42,
  "temperature": 24.5,
  "humidity": 61,
  "waterLevel": "OK",
  "pumpOn": false,
  "createdAt": "2026-12-20T10:00:00.000Z",
  "updatedAt": "2026-12-20T10:00:00.000Z"
}
```

**Errors: `400 Bad Request`** when a field is missing or breaks a rule from the Reading table. Example:

```json
{ "error": "soilMoisture must be between 0 and 100" }
```

### GET /api/readings/latest

**Purpose:** get the most recent reading (used by the dashboard's live reading cards).

**Query params:** none.

**Success: `200 OK`** returns one reading, in the same shape as the `POST /api/readings` response.

**Errors: `404 Not Found`** when no readings have been saved yet.

```json
{ "error": "No readings yet" }
```

### GET /api/readings?hours=24

**Purpose:** get the reading history for the chart and history section.

**Query params:**

| Param   | Rules                                 | Default |
| ------- | ------------------------------------- | ------- |
| `hours` | whole number from 1 to 168 (= 7 days) | `24`    |

**Success: `200 OK`** returns an array of **at most 500 points**, **oldest first**, covering the whole window.

To keep the response small, the server **downsamples** the history: it splits the window into at most 500 equal time slots and returns **one averaged point per slot**. For 24 h each slot is about 3 minutes; for 7 days about 20 minutes. Slots with no readings are left out, and when there are only a few readings each one comes back as its own point.

Each point has this shape:

```json
{
  "createdAt": "2026-12-20T10:00:00.000Z",
  "soilMoisture": 42,
  "temperature": 24.5,
  "humidity": 61
}
```

- `createdAt`: time of the first reading in the slot
- `soilMoisture`, `humidity`: slot average, rounded to a whole number
- `temperature`: slot average, rounded to 1 decimal
- No `_id`, `deviceId`, `waterLevel` or `pumpOn`. Use `GET /api/readings/latest` for a full reading.

If there are no readings in that period, the array is empty (`[]`).

**Errors: `400 Bad Request`** when `hours` is not a whole number from 1 to 168.

```json
{ "error": "hours must be a whole number between 1 and 168" }
```

### GET /api/settings

**Purpose:** get the current settings (polled by the ESP32, shown on the dashboard's control panel).

**Query params:** none.

**Success: `200 OK`**

```json
{
  "_id": "6766a1f2c3b4a5d6e7f80999",
  "mode": "auto",
  "manualPump": false,
  "moistureMin": 35,
  "moistureMax": 60,
  "createdAt": "...",
  "updatedAt": "..."
}
```

If no settings exist yet, the server creates them with the default values first, then returns them. This endpoint therefore never returns 404.

### PUT /api/settings

**Purpose:** update the settings from the dashboard.

**Request body:** send **any** of the 4 fields (`mode`, `manualPump`, `moistureMin`, `moistureMax`). Fields you leave out keep their current values. Example:

```json
{ "mode": "manual", "manualPump": true }
```

**Success: `200 OK`** returns the **full** updated settings, in the same shape as `GET /api/settings`.

**Errors: `400 Bad Request`**

| Situation                                        | Error message                                    |
| ------------------------------------------------ | ------------------------------------------------ |
| A field that is not one of the 4 (e.g. `colour`) | `Unknown field: colour`                          |
| Empty body `{}`                                  | `No settings provided`                           |
| `mode` is not `"auto"` or `"manual"`             | `mode must be 'auto' or 'manual'`                |
| `manualPump` is not `true` or `false`            | `manualPump must be true or false`               |
| `moistureMin` is not a number from 0 to 100      | `moistureMin must be a number between 0 and 100` |
| `moistureMax` is not a number from 0 to 100      | `moistureMax must be a number between 0 and 100` |
| `moistureMin` is not lower than `moistureMax`    | `moistureMin must be lower than moistureMax`     |

The `moistureMin` / `moistureMax` comparison uses the final values after the update. For example, sending only `{ "moistureMin": 70 }` while `moistureMax` is 60 is rejected.

### GET /api/pump-events?limit=20

**Purpose:** get the pump activity log for the dashboard.

**Query params:**

| Param   | Rules                      | Default |
| ------- | -------------------------- | ------- |
| `limit` | whole number from 1 to 100 | `20`    |

**Success: `200 OK`** returns an array of pump events, **newest first**.

```json
[
  {
    "_id": "...",
    "deviceId": "node-01",
    "startedAt": "2026-12-20T10:05:00.000Z",
    "endedAt": null,
    "durationSec": null,
    "trigger": "auto"
  },
  {
    "_id": "...",
    "deviceId": "node-01",
    "startedAt": "2026-12-20T10:00:00.000Z",
    "endedAt": "2026-12-20T10:01:10.000Z",
    "durationSec": 70,
    "trigger": "manual"
  }
]
```

The first event has `endedAt: null`, which means the pump is still running.

**Errors: `400 Bad Request`** when `limit` is not a whole number from 1 to 100.

```json
{ "error": "limit must be a whole number between 1 and 100" }
```

### GET /api/health

**Purpose:** check that the server is running and connected to MongoDB (used by the dashboard's API status badge).

**Success: `200 OK`**

```json
{ "status": "ok", "db": "connected", "uptimeSec": 42 }
```

### General errors

These can happen on any endpoint.

| Situation                      | Status | Response                                        |
| ------------------------------ | ------ | ----------------------------------------------- |
| Unknown route                  | 404    | `{ "error": "Route not found" }`                |
| Request body is not valid JSON | 400    | `{ "error": "Request body is not valid JSON" }` |
| Unexpected server failure      | 500    | `{ "error": "Internal server error" }`          |

## 4. Control logic

### Auto mode and hysteresis

In auto mode the pump is controlled by soil moisture using **two thresholds** (`moistureMin` and `moistureMax`). This is called hysteresis.

Example with `moistureMin` = 35 and `moistureMax` = 60:

1. Moisture drops **below 35** → the pump turns **ON**.
2. The pump **stays on** while moisture rises through 36, 40, 50…
3. Moisture reaches **60** → the pump turns **OFF**.
4. The pump **stays off** while moisture slowly falls again, until it drops below 35.

**Why two thresholds?** With a single threshold (for example 35), the moisture would hover around that one value, so the pump would switch on and off every few seconds (flicker). That wears out the relay and pump and wastes power. Two thresholds give the soil a proper watering and then a rest.

### Manual mode

When `mode` is `"manual"`, the pump simply follows `manualPump` (`true` = on, `false` = off). The moisture thresholds are ignored.

### Safety rule

If `waterLevel` is `"LOW"`, the pump is **always OFF**, in **every** mode (auto and manual), so it never runs dry.

### Pump log

The backend keeps the pump log itself, based on the `pumpOn` value in each new reading:

- When `pumpOn` changes from `false` to `true`, the backend **opens** a new pump event (`startedAt` = now, `endedAt` = `null`, `durationSec` = `null`, `trigger` = the current mode).
- When `pumpOn` changes from `true` to `false`, the backend **closes** the open event (sets `endedAt` and `durationSec`).

## 5. Communication flow

Every cycle (every 10 seconds on the ESP32, every 3 seconds on the simulator):

1. The ESP32 **GETs** `/api/settings` to read the current mode, `manualPump` and thresholds.
2. The ESP32 **decides the pump state** using the control logic in section 4 and its own sensor values, and switches the relay.
3. The ESP32 **POSTs** the reading (including the new `pumpOn` value) to `/api/readings`.
4. The backend **saves** the reading in MongoDB and **updates the pump log** if `pumpOn` changed.
5. The dashboard **polls** the API every few seconds (latest reading, history, pump events, health) and shows the new data.

The ESP32 **polls** the backend for settings rather than receiving pushes from it. This is simpler to build and works even when the ESP32 is connected behind a phone hotspot, where the server cannot reach it directly.

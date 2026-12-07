# Smart IoT-Based Irrigation System for Water Conservation on Small Farms

**Emerging Technologies Bootcamp – Group 3, University of Nairobi**

## Overview

The system automatically waters crops when the soil becomes too dry and stops once the soil is moist enough, saving water on small farms. A web dashboard lets the farmer monitor live conditions, view history and pump activity and switch between automatic and manual control.

Every part of the system, firmware, backend API and dashboard, is built by the team
from scratch. No ready-made IoT or cloud platforms (Blynk, ThingSpeak, Firebase)
are used.

## Team

| Member | Responsibilities |
| ------ | ---------------- |
| Liz (Elizabeth Gitau) | Repo owner – _TBD_ |
| Hodhan | _TBD_ |
| Salma | _TBD_ |
| Iman | _TBD_ |

## How it works

```
 ┌──────────────────────┐   POST reading every 10 s   ┌──────────────────┐      ┌──────────────┐
 │ ESP32 + sensors      │ ──────────────────────────> │ Backend API      │ ───> │ MongoDB      │
 │ (soil, DHT11, water  │                             │ (Node + Express) │      │ (local)      │
 │  level, relay, pump) │ <────── polls settings ──── │                  │      └──────────────┘
 └──────────────────────┘                             └──────────────────┘
                                                              ^
                                                              │ REST (fetch)
                                                      ┌──────────────────┐
                                                      │ React dashboard  │
                                                      └──────────────────┘
```

- **Auto mode:** the pump starts when soil moisture drops below `moistureMin` and stops when it reaches `moistureMax`. Two thresholds (hysteresis) stop the pump flickering.
- **Manual mode:** the farmer switches the pump on/off from the dashboard.
- **Safety:** the pump will not run when the water tank level is LOW.

## Hardware

- ESP32 DevKit
- Capacitive soil moisture sensor v1.2
- DHT11 temperature & humidity sensor
- Water level sensor
- 5 V single-channel relay module
- Mini DC submersible pump + tubing
- Green/red LEDs, buzzer, breadboard, jumper wires, resistors

### Pin map

| Component | ESP32 pin |
| --------- | --------- |
| Soil moisture AOUT | GPIO 34 (ADC1) |
| Water level S | GPIO 35 (ADC1) |
| DHT11 data | GPIO 4 |
| Relay IN | GPIO 26 |
| Green LED | GPIO 25 |
| Red LED | GPIO 27 |
| Buzzer | GPIO 13 |

Analog sensors use ADC1 pins because ADC2 does not work while WiFi is on.

## Tech stack

| Part | Technology |
| ---- | ---------- |
| Firmware | C++ on ESP32 (Arduino IDE 2) |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB Community Server (local) |
| Dashboard | React (Vite), plain CSS, custom SVG charts |
| Simulator | Node.js (no dependencies) |
| API testing | Postman |
| Version control | Git + GitHub |

## Repository structure

```
smart-irrigation/
├── backend/     # Express REST API + MongoDB models
├── dashboard/   # React web dashboard
├── simulator/   # Fake ESP32 for testing without hardware
├── firmware/    # ESP32 Arduino code
└── docs/        # API contract, diagrams, Postman collection
```

## Getting started

> Sections below become usable as each part of the system is built.

### Prerequisites

- Git, Node.js (LTS), MongoDB Community Server + Compass, VS Code, Postman
- Arduino IDE 2 with the ESP32 board package (firmware only)
- Use **Git Bash** as your terminal on Windows

### 1. Clone the repo

```bash
git clone https://github.com/lizziegitau/smart-irrigation.git
cd smart-irrigation
```

### 2. Run the backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Check it works: open `http://127.0.0.1:4000/api/health` in your browser.

### 3. Run the simulator (no hardware needed)

In a second terminal:

```bash
cd simulator
node simulator.js
```

### 4. Run the dashboard

In a third terminal:

```bash
cd dashboard
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### 5. Flash the firmware

Open the sketch in `firmware/` with Arduino IDE 2, copy `secrets.example.h` to `secrets.h`, fill in the WiFi details and server address, select **ESP32 Dev Module** and upload.

## API

The full request/response formats are in [`docs/api-contract.md`](docs/api-contract.md).

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| POST | `/api/readings` | ESP32 sends a reading |
| GET | `/api/readings/latest` | Latest reading |
| GET | `/api/readings?hours=24` | Reading history (max 168 h) |
| GET | `/api/settings` | Current settings |
| PUT | `/api/settings` | Update settings |
| GET | `/api/pump-events?limit=20` | Pump activity log |
| GET | `/api/health` | Server health check |

## Contributing workflow

Nobody pushes directly to `main`. Every change goes through a branch and a pull request.

1. Get the latest code: `git checkout main` then `git pull`
2. Create a branch: `git checkout -b feature/<your-name>-<short-description>`
   (e.g. `feature/liz-settings-route`)
3. Commit small, clear changes: `git add .` then `git commit -m "feat: add settings route"`
4. Push the branch: `git push -u origin <branch-name>`
5. Open a pull request on GitHub and ask a teammate to review it
6. After approval, merge it on GitHub

**Commit message prefixes:** `feat:` new feature · `fix:` bug fix · `docs:` documentation ·
`chore:` setup/config · `test:` tests

**Never commit:** `.env`, `firmware/**/secrets.h`, `node_modules/`

## Project status

- [x] Repository and project structure
- [ ] API contract
- [ ] Backend API
- [ ] ESP32 simulator
- [ ] React dashboard
- [ ] Sensor firmware + calibration
- [ ] Relay, pump and control logic
- [ ] WiFi integration with backend
- [ ] Testing, enclosure and demo
import { useEffect, useState } from 'react';
import usePolling from '../hooks/usePolling';
import { getLatestReading, getSettings } from '../api';
import './ReadingCards.css';

// A reading older than this means the device has stopped sending data
const OFFLINE_AFTER_SEC = 30;

// Dry / Good / Wet label for the soil card, based on the thresholds in settings
function getSoilStatus(moisture, settings) {
  if (!settings) return null;
  if (moisture < settings.moistureMin) {
    return { label: 'Dry', className: 'status-dry' };
  }
  if (moisture >= settings.moistureMax) {
    return { label: 'Wet', className: 'status-wet' };
  }
  return { label: 'Good', className: 'status-good' };
}

// 4 -> "4 s", 125 -> "2 min", 7300 -> "2 h"
function formatAge(seconds) {
  if (seconds < 60) return seconds + ' s';
  if (seconds < 3600) return Math.floor(seconds / 60) + ' min';
  return Math.floor(seconds / 3600) + ' h';
}

export default function ReadingCards() {
  const { data: reading, error, loading } = usePolling(getLatestReading, 5000);
  const { data: settings } = usePolling(getSettings, 10000);

  // Current time, updated every second so "Last updated" ticks between polls
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(intervalId); // stop the timer on unmount
  }, []);

  let content;

  if (loading) {
    content = <p className="muted">Loading readings…</p>;
  } else if (!reading) {
    // No data at all yet
    content =
      error === 'No readings yet' ? (
        <p className="muted">Waiting for the first reading from the device…</p>
      ) : (
        <p className="error-text">Can&apos;t reach the API</p>
      );
  } else {
    // We have a reading (maybe an old one if the latest request failed)
    const ageSec = Math.max(0, Math.floor((now - new Date(reading.createdAt).getTime()) / 1000));
    const isOffline = ageSec > OFFLINE_AFTER_SEC;
    const soil = getSoilStatus(reading.soilMoisture, settings);
    const barWidth = Math.min(100, Math.max(0, reading.soilMoisture));
    const tankLow = reading.waterLevel === 'LOW';

    content = (
      <>
        {isOffline && (
          <div className="offline-banner" role="alert">
            No data from the device for {formatAge(ageSec)} – check the ESP32 / simulator
          </div>
        )}

        <div className={'reading-grid' + (isOffline ? ' is-offline' : '')}>
          {/* Soil moisture */}
          <div className="reading-card">
            <div className="reading-label">
              <span aria-hidden="true">💧</span> Soil moisture
            </div>
            <div className="reading-value">{reading.soilMoisture}%</div>
            <div
              className="moisture-bar"
              role="progressbar"
              aria-label="Soil moisture"
              aria-valuenow={reading.soilMoisture}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={'moisture-bar-fill ' + (soil ? soil.className : '')}
                style={{ width: barWidth + '%' }}
              />
            </div>
            {soil && <div className={'reading-status ' + soil.className}>{soil.label}</div>}
            {settings && (
              <p className="reading-note muted">
                Target {settings.moistureMin}–{settings.moistureMax}%
              </p>
            )}
          </div>

          {/* Temperature */}
          <div className="reading-card">
            <div className="reading-label">
              <span aria-hidden="true">🌡️</span> Temperature
            </div>
            <div className="reading-value">{Number(reading.temperature).toFixed(1)} °C</div>
          </div>

          {/* Humidity */}
          <div className="reading-card">
            <div className="reading-label">
              <span aria-hidden="true">💨</span> Humidity
            </div>
            <div className="reading-value">{reading.humidity}%</div>
          </div>

          {/* Water tank */}
          <div className="reading-card">
            <div className="reading-label">
              <span aria-hidden="true">🪣</span> Water tank
            </div>
            <div className={'reading-value ' + (tankLow ? 'text-low' : 'text-ok')}>
              {tankLow ? 'LOW' : 'OK'}
            </div>
            {tankLow && <p className="reading-note text-low">Refill the tank – pump disabled</p>}
          </div>

          {/* Pump */}
          <div className="reading-card">
            <div className="reading-label">
              <span aria-hidden="true">⚙️</span> Pump
            </div>
            <div className={'reading-value ' + (reading.pumpOn ? 'text-ok' : 'text-off')}>
              {reading.pumpOn ? 'ON' : 'OFF'}
            </div>
            {reading.pumpOn && <p className="reading-note text-ok">Watering</p>}
          </div>
        </div>

        <p className="muted last-updated">Last updated {formatAge(ageSec)} ago</p>
      </>
    );
  }

  return (
    <section className="card">
      <h2>Live readings</h2>
      {content}
    </section>
  );
}

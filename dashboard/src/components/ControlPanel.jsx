import { useState } from 'react';
import usePolling from '../hooks/usePolling';
import { getLatestReading, getSettings, updateSettings } from '../api';
import './ControlPanel.css';

export default function ControlPanel() {
  const { data: settings, loading, refresh } = usePolling(getSettings, 10000);
  const { data: reading } = usePolling(getLatestReading, 5000);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // What the user typed. null = not editing, so the saved value is shown
  const [minInput, setMinInput] = useState(null);
  const [maxInput, setMaxInput] = useState(null);

  function resetInputs() {
    setMinInput(null);
    setMaxInput(null);
    setError('');
  }

  // Every button uses this to send its changes to the backend
  async function save(changes) {
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      await updateSettings(changes);
      refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      if ('moistureMin' in changes) resetInputs();
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <section className="card">
        <h2>Controls</h2>
        <p className="muted">Loading settings…</p>
      </section>
    );
  }

  if (!settings) {
    return (
      <section className="card">
        <h2>Controls</h2>
        <p className="error-text">Can't load settings</p>
      </section>
    );
  }

  const { mode, manualPump, moistureMin, moistureMax } = settings;
  const isAuto = mode === 'auto';
  const minValue = minInput ?? moistureMin;
  const maxValue = maxInput ?? moistureMax;

  // Typed values are text and saved values are numbers, so compare both as text
  const isChanged =
    String(minValue) !== String(moistureMin) || String(maxValue) !== String(moistureMax);

  function saveThresholds() {
    const min = Number(minValue);
    const max = Number(maxValue);

    if (minValue === '' || maxValue === '') {
      setError('Fill in both numbers');
    } else if (min < 0 || max > 100 || min >= max) {
      setError('Use numbers from 0 to 100, with start lower than stop');
    } else {
      save({ moistureMin: min, moistureMax: max });
    }
  }

  return (
    <section className="card">
      <h2>Controls</h2>

      <h3>Mode</h3>
      <div className="button-row">
        <button
          type="button"
          className={isAuto ? 'btn btn-primary' : 'btn btn-outline'}
          disabled={saving}
          onClick={() => save({ mode: 'auto', manualPump: false })}
        >
          Auto
        </button>
        <button
          type="button"
          className={isAuto ? 'btn btn-outline' : 'btn btn-primary'}
          disabled={saving}
          onClick={() => save({ mode: 'manual', manualPump: false })}
        >
          Manual
        </button>
      </div>
      {isAuto ? (
        <p className="muted">
          Waters automatically when soil drops below {moistureMin}% and stops at {moistureMax}%
        </p>
      ) : (
        <p className="muted">You control the pump directly</p>
      )}

      <h3>Pump</h3>
      <button
        type="button"
        className={manualPump ? 'btn btn-danger pump-button' : 'btn btn-primary pump-button'}
        disabled={saving || isAuto}
        onClick={() => save({ manualPump: !manualPump })}
      >
        {manualPump ? 'Turn pump OFF' : 'Turn pump ON'}
      </button>
      {reading && <p>Actual pump status: {reading.pumpOn ? 'ON' : 'OFF'}</p>}
      {isAuto && <p className="muted">Switch to Manual to control the pump</p>}
      <p className="muted">For safety, the pump won't run if the water tank is LOW</p>

      <h3>Moisture thresholds</h3>
      <label className="field">
        Start watering below (%)
        <input
          type="number"
          min="0"
          max="100"
          step="1"
          value={minValue}
          disabled={saving}
          onChange={(e) => setMinInput(e.target.value)}
        />
      </label>
      <label className="field">
        Stop watering at (%)
        <input
          type="number"
          min="0"
          max="100"
          step="1"
          value={maxValue}
          disabled={saving}
          onChange={(e) => setMaxInput(e.target.value)}
        />
      </label>
      <div className="button-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !isChanged}
          onClick={saveThresholds}
        >
          Save
        </button>
        <button type="button" className="btn" disabled={saving} onClick={resetInputs}>
          Reset
        </button>
      </div>

      {saving && <p className="muted">Saving…</p>}
      {error && <p className="error-text">{error}</p>}
      {saved && !error && <p className="success-text">Saved ✓</p>}
    </section>
  );
}

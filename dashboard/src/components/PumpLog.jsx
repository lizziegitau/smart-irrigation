import { useEffect, useState } from 'react';
import { getPumpEvents } from '../api';
import usePolling from '../hooks/usePolling';
import './PumpLog.css';

// ---- Helpers --------------------------------------------------------------

// Two digits: 5 -> "05"
function pad2(n) {
  return String(n).padStart(2, '0');
}

// Seconds -> "mm:ss", or "h:mm:ss" from one hour up. 70 -> "01:10", 3725 -> "1:02:05"
function formatDuration(sec) {
  const total = Math.max(0, Math.round(sec)); // never show a negative time
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    return hours + ':' + pad2(minutes) + ':' + pad2(seconds);
  }
  return pad2(minutes) + ':' + pad2(seconds);
}

// ISO time -> "20 Dec, 10:05:00", shown in the browser's own time zone
function formatTime(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

// How long a run lasted: the saved durationSec, or "so far" if it's still running
function runSeconds(event, now) {
  if (event.endedAt === null) {
    return (now - new Date(event.startedAt).getTime()) / 1000;
  }
  return event.durationSec;
}

// ---- Table ----------------------------------------------------------------

function PumpTable({ events, now }) {
  const totalSec = events.reduce((sum, event) => sum + runSeconds(event, now), 0);

  return (
    <>
      <p className="muted pump-log-summary">
        {events.length} {events.length === 1 ? 'run' : 'runs'} · {formatDuration(totalSec)} total
      </p>

      <div className="pump-log-scroll">
        <table className="pump-log-table">
          <thead>
            <tr>
              <th>Started</th>
              <th>Ended</th>
              <th>Duration</th>
              <th>Trigger</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => {
              const running = event.endedAt === null;
              return (
                <tr key={event._id} className={running ? 'pump-log-running' : undefined}>
                  <td>{formatTime(event.startedAt)}</td>
                  <td>
                    {running ? (
                      <span className="pump-log-live">
                        <span className="pump-log-dot" aria-hidden="true" />
                        Running…
                      </span>
                    ) : (
                      formatTime(event.endedAt)
                    )}
                  </td>
                  <td>{formatDuration(runSeconds(event, now))}</td>
                  <td>
                    <span className={'badge pump-badge-' + event.trigger}>{event.trigger}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---- Card -----------------------------------------------------------------

export default function PumpLog() {
  const { data, error, loading } = usePolling(getPumpEvents, 10000);

  // The current time, refreshed every second so a running pump's duration counts up live.
  // It lives in state because calling Date.now() directly while rendering is impure.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  let content;
  if (loading) {
    content = <p className="muted">Loading pump activity…</p>;
  } else if (!data) {
    // The very first request failed, so there's nothing to show yet
    content = (
      <>
        <p className="error-text">Can't load pump log</p>
        <p className="muted">{error}</p>
      </>
    );
  } else if (data.length === 0) {
    content = <p className="muted">No pump activity yet</p>;
  } else {
    content = <PumpTable events={data} now={now} />;
  }

  return (
    <section className="card">
      <h2>Pump log</h2>
      {/* usePolling keeps the old data when a request fails, so say it may be stale */}
      {error && data && <p className="error-text pump-log-stale">Showing last known data</p>}
      {content}
    </section>
  );
}

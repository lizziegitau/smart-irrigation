import usePolling from './hooks/usePolling';
import { getHealth } from './api';
import ReadingCards from './components/ReadingCards';
import ControlPanel from './components/ControlPanel';
import HistorySection from './components/HistorySection';
import PumpLog from './components/PumpLog';
import './App.css';

// Decides what the API status pill shows, based on the health check
function getApiStatus(health, error, loading) {
  if (loading) {
    return { label: 'Checking API…', className: 'status-pill' };
  }
  // Check error FIRST: usePolling keeps the old data when a request fails, so after the
  // backend stops, `health` still holds the last successful ("connected") response.
  if (error) {
    return { label: 'API offline', className: 'status-pill status-offline' };
  }
  if (health.db !== 'connected') {
    return { label: 'DB offline', className: 'status-pill status-warning' };
  }
  return { label: 'API online', className: 'status-pill status-online' };
}

export default function App() {
  const { data: health, error, loading } = usePolling(getHealth, 10000);
  const apiStatus = getApiStatus(health, error, loading);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Smart Irrigation Dashboard</h1>
        {/* role="status" makes screen readers announce changes; hover shows the error */}
        <span className={apiStatus.className} role="status" title={error || ''}>
          {apiStatus.label}
        </span>
      </header>

      <main className="dashboard-grid">
        <div className="full-width">
          <ReadingCards />
        </div>
        <ControlPanel />
        <PumpLog />
        <div className="full-width">
          <HistorySection />
        </div>
      </main>
    </div>
  );
}

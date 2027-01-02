import LineChart from './LineChart';

// TEMPORARY demo of the #13 chart with fake data.
// #14 replaces all of this with the real readings from GET /api/readings.

// Built once when the module loads, not during render. That matters for more than
// tidiness: the values use Math.random(), and hovering the chart sets state, which
// re-renders this component. Generated during render, the line would jump about
// under the mouse. Keeping it out here also satisfies the react-hooks/purity rule,
// which forbids calling Date.now() or Math.random() while rendering.
const NOW = Date.now();

function makeSeries(count, minutesApart, shape) {
  return Array.from({ length: count }, (_, i) => ({
    time: new Date(NOW - (count - 1 - i) * minutesApart * 60000).toISOString(),
    value: shape(i),
  }));
}

// 1. fixed 0-100 range with the two moisture thresholds
const DEMO_SOIL = makeSeries(60, 1, (i) => 40 + 15 * Math.sin(i / 6) + Math.random() * 3);

// 2. no yMin/yMax, so the chart works the range out itself
const DEMO_TEMPERATURE = makeSeries(60, 1, (i) => 23 + 2 * Math.sin(i / 9) + Math.random() * 0.4);

// 3. a range of three days, to check the labels switch to dates
const DEMO_THREE_DAYS = makeSeries(40, 108, (i) => 40 + 15 * Math.sin(i / 6) + Math.random() * 3);

// 4. exactly one reading
const DEMO_SINGLE = makeSeries(1, 1, () => 47);

export default function HistorySection() {
  return (
    <section className="card">
      <h2>History</h2>
      <p className="muted">Demo data while #14 is being built.</p>

      <h3>Soil moisture — fixed 0–100 range with thresholds</h3>
      <LineChart
        data={DEMO_SOIL}
        yMin={0}
        yMax={100}
        unit="%"
        color="var(--primary)"
        label="Soil moisture"
        thresholds={[
          { value: 35, label: 'Min 35%', color: 'var(--warning)' },
          { value: 60, label: 'Max 60%', color: 'var(--info)' },
        ]}
      />

      <h3>Temperature — automatic range</h3>
      <LineChart data={DEMO_TEMPERATURE} unit="°C" color="var(--danger)" label="Temperature" />

      <h3>Three days — labels become dates</h3>
      <LineChart
        data={DEMO_THREE_DAYS}
        yMin={0}
        yMax={100}
        unit="%"
        label="Soil moisture, 3 days"
      />

      <h3>A single reading</h3>
      <LineChart data={DEMO_SINGLE} yMin={0} yMax={100} unit="%" label="Single reading" />

      <h3>No data at all</h3>
      <LineChart data={[]} unit="%" label="Empty chart" />
    </section>
  );
}

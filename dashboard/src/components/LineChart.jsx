import { useRef, useState } from 'react';
import './LineChart.css';

// A line chart drawn with plain SVG. No chart library.
//
// SVG has its own coordinate system: (0, 0) is the TOP-left corner and y grows
// DOWNWARDS, which is upside down compared to a maths graph. So the two "scale"
// functions below are the heart of the file: they turn a data point into a
// position on the picture.

// The drawing is always 600 units wide. The viewBox makes the browser stretch
// that to whatever width the card actually is, so one number works everywhere.
const WIDTH = 600;

// Blank space around the plot, to leave room for the labels.
// The right side is wide because threshold labels ("Min 35%") sit there.
const MARGIN = { top: 12, right: 70, bottom: 28, left: 44 };

const Y_TICKS = 5; // how many horizontal grid lines
const X_TICKS = 5; // how many time labels along the bottom

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAY_MS = 24 * 60 * 60 * 1000;

// Accepts an ISO string or a Date and gives back a plain number of milliseconds,
// because you cannot do arithmetic on a Date directly.
function toTime(value) {
  return new Date(value).getTime();
}

// Two digits, so 9:5 becomes "09:05".
function pad2(n) {
  return String(n).padStart(2, '0');
}

// Finds the smallest and largest finite numbers without spreading
// an entire array into Math.min() or Math.max().
function getMinMax(values) {
  let min = Infinity;
  let max = -Infinity;

  for (const value of values) {
    if (Number.isFinite(value)) {
      if (value < min) min = value;
      if (value > max) max = value;
    }
  }

  return { min, max };
}

// "14:30" for a short range, "18 Dec" for a long one. Written by hand rather than
// with toLocaleTimeString so it looks the same on every examiner's laptop.
function formatTime(ms, spansMoreThanADay) {
  const d = new Date(ms);
  if (spansMoreThanADay) {
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

// Axis numbers should be readable, not 42.37499999. One decimal is plenty.
function formatValue(v) {
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

// Works out the top and bottom of the Y axis.
// If the caller gave yMin / yMax we obey them. Otherwise we take the smallest and
// largest values in the data and add 10% breathing room so the line is not glued
// to the edges.
// Not exported: Vite's Fast Refresh only works when a .jsx file exports nothing
// but components, and the lint rule enforces that.
function resolveYRange(values, yMin, yMax) {
  const givenMin = typeof yMin === 'number';
  const givenMax = typeof yMax === 'number';
  if (givenMin && givenMax) {
    return widenIfFlat(yMin, yMax);
  }

  const safe = values.filter((v) => Number.isFinite(v));
  if (safe.length === 0) {
    return { lo: givenMin ? yMin : 0, hi: givenMax ? yMax : 1 };
  }

  const { min: dataLo, max: dataHi } = getMinMax(safe);
  const padding = (dataHi - dataLo) * 0.1;

  return widenIfFlat(givenMin ? yMin : dataLo - padding, givenMax ? yMax : dataHi + padding);
}

// A chart whose top equals its bottom would divide by zero, and every point would
// land on the same line. Spread it out by 1 in each direction.
function widenIfFlat(lo, hi) {
  if (lo === hi) {
    return { lo: lo - 1, hi: hi + 1 };
  }
  return { lo, hi };
}

export default function LineChart({
  data = [],
  yMin,
  yMax,
  unit = '',
  color = 'var(--primary)',
  thresholds = [],
  height = 220,
  label = 'Line chart',
}) {
  // Which point the mouse is nearest, or null when the pointer is away.
  const [hoverIndex, setHoverIndex] = useState(null);
  const svgRef = useRef(null);

  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const plotRight = MARGIN.left + plotWidth;
  const plotBottom = MARGIN.top + plotHeight;

  // Nothing to draw at all.
  if (!Array.isArray(data) || data.length === 0) {
    return (
      <svg
        className="chart"
        viewBox={`0 0 ${WIDTH} ${height}`}
        width="100%"
        role="img"
        aria-label={label + ': no data'}
      >
        <text className="chart-empty" x={WIDTH / 2} y={height / 2} textAnchor="middle">
          No data for this period
        </text>
      </svg>
    );
  }

  const times = data.map((d) => toTime(d.time));
  const values = data.map((d) => Number(d.value));

  const { min: tMin, max: tMax } = getMinMax(times);
  const spansMoreThanADay = tMax - tMin > DAY_MS;

  const { lo, hi } = resolveYRange(values, yMin, yMax);

  // ---- the two scale functions -------------------------------------------
  // How far along the time range this moment is (0 = oldest, 1 = newest),
  // multiplied by the width of the plot.
  function xScale(t) {
    if (tMax === tMin) {
      return MARGIN.left + plotWidth / 2; // every point at the same instant: centre it
    }
    return MARGIN.left + ((t - tMin) / (tMax - tMin)) * plotWidth;
  }

  // The same idea, then flipped: a big value must give a SMALL y, because y grows
  // downwards. That is what subtracting from plotBottom does.
  function yScale(v) {
    return plotBottom - ((v - lo) / (hi - lo)) * plotHeight;
  }
  // ------------------------------------------------------------------------

  const points = data.map((d, i) => ({
    x: xScale(times[i]),
    y: yScale(values[i]),
    time: times[i],
    value: values[i],
  }));

  const polyline = points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

  // Evenly spaced values from the bottom of the axis to the top.
  const yTicks = Array.from({ length: Y_TICKS }, (_, i) => lo + ((hi - lo) * i) / (Y_TICKS - 1));

  // Evenly spaced moments from the oldest to the newest.
  // With a single reading there is only one moment to label: five copies of it
  // would all land in the middle and print on top of each other.
  const xTickTimes =
    tMin === tMax
      ? [tMin]
      : Array.from({ length: X_TICKS }, (_, i) => tMin + ((tMax - tMin) * i) / (X_TICKS - 1));

  // Ticks are evenly spaced in time, so over a range of two or three days two of
  // them can fall on the same calendar day and print "15 Dec" twice. Blank the
  // repeat rather than show it: a repeated label reads as a mistake.
  const xTicks = xTickTimes.map((t, i, all) => {
    const text = formatTime(t, spansMoreThanADay);
    const previous = i > 0 ? formatTime(all[i - 1], spansMoreThanADay) : null;
    return { time: t, text: text === previous ? '' : text };
  });

  // A threshold outside the visible range cannot be drawn honestly: its line would
  // sit outside the box. Leave those out rather than pinning them to the edge,
  // where they would look like a value they are not.
  const visibleThresholds = thresholds.filter((t) => t.value >= lo && t.value <= hi);

  const last = points[points.length - 1];
  const active = hoverIndex === null ? null : points[hoverIndex];

  // The mouse gives a position on the screen; the SVG thinks in its own 600 units.
  // getBoundingClientRect tells us how big the SVG currently is on screen, so we
  // can convert between the two.
  function handleMouseMove(event) {
    const svg = svgRef.current;
    if (!svg) return;

    const box = svg.getBoundingClientRect();
    if (box.width === 0) return;

    const svgX = ((event.clientX - box.left) / box.width) * WIDTH;

    // Walk the points and keep the one whose x is closest to the pointer.
    let nearest = 0;
    let smallestGap = Infinity;
    for (let i = 0; i < points.length; i++) {
      const gap = Math.abs(points[i].x - svgX);
      if (gap < smallestGap) {
        smallestGap = gap;
        nearest = i;
      }
    }
    setHoverIndex(nearest);
  }

  const { min: valueMin, max: valueMax } = getMinMax(values);

  const summary =
    `${label}: ${data.length} readings, ` +
    `from ${formatValue(valueMin)}${unit} to ${formatValue(valueMax)}${unit}`;

  return (
    <svg
      ref={svgRef}
      className="chart"
      viewBox={`0 0 ${WIDTH} ${height}`}
      width="100%"
      role="img"
      aria-label={summary}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverIndex(null)}
    >
      {/* 1. Horizontal grid lines and their numbers, drawn first so everything
             else sits on top of them. */}
      {yTicks.map((v) => (
        <g key={'y' + v}>
          <line
            className="chart-grid"
            x1={MARGIN.left}
            y1={yScale(v)}
            x2={plotRight}
            y2={yScale(v)}
          />
          <text
            className="chart-label"
            x={MARGIN.left - 8}
            y={yScale(v)}
            textAnchor="end"
            dominantBaseline="middle"
          >
            {formatValue(v)}
            {unit}
          </text>
        </g>
      ))}

      {/* 2. Time labels along the bottom. The first and last are pulled inwards
             so they do not hang off the ends of the axis. */}
      {xTicks.map((tick, i) => (
        <text
          key={'x' + i}
          className="chart-label"
          x={xScale(tick.time)}
          y={plotBottom + 16}
          textAnchor={
            xTicks.length === 1
              ? 'middle'
              : i === 0
                ? 'start'
                : i === xTicks.length - 1
                  ? 'end'
                  : 'middle'
          }
        >
          {tick.text}
        </text>
      ))}

      {/* 3. The two axis lines. */}
      <line
        className="chart-axis"
        x1={MARGIN.left}
        y1={MARGIN.top}
        x2={MARGIN.left}
        y2={plotBottom}
      />
      <line
        className="chart-axis"
        x1={MARGIN.left}
        y1={plotBottom}
        x2={plotRight}
        y2={plotBottom}
      />

      {/* 4. Dashed threshold lines, with their labels in the right margin. */}
      {visibleThresholds.map((t) => (
        <g key={'t' + t.value + t.label}>
          <line
            className="chart-threshold"
            x1={MARGIN.left}
            y1={yScale(t.value)}
            x2={plotRight}
            y2={yScale(t.value)}
            stroke={t.color || 'var(--muted)'}
          />
          <text
            className="chart-label chart-threshold-label"
            x={plotRight + 6}
            y={yScale(t.value)}
            dominantBaseline="middle"
            fill={t.color || 'var(--muted)'}
          >
            {t.label}
          </text>
        </g>
      ))}

      {/* 5. The data itself. A single point has no line to draw, only a dot. */}
      {points.length > 1 && (
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
      )}

      {/* 6. The newest reading, marked and labelled.
             The label sits ABOVE the dot, not beside it: the right margin belongs
             to the threshold labels, and a last value near a threshold used to
             print straight on top of one. Clamped so it cannot escape the plot. */}
      <circle cx={last.x} cy={last.y} r="3.5" fill={color} />
      <text
        className="chart-label chart-value-label"
        x={last.x}
        y={Math.min(Math.max(last.y - 10, MARGIN.top + 9), plotBottom - 3)}
        textAnchor="end"
        fill={color}
      >
        {formatValue(last.value)}
        {unit}
      </text>

      {/* 7. Hover: a guide line down the chart and the value under the pointer. */}
      {active && (
        <g className="chart-hover">
          <line
            className="chart-hover-line"
            x1={active.x}
            y1={MARGIN.top}
            x2={active.x}
            y2={plotBottom}
          />
          <circle cx={active.x} cy={active.y} r="4" fill={color} stroke="#fff" strokeWidth="1.5" />
          <text
            className="chart-label chart-hover-label"
            x={active.x < plotRight - 70 ? active.x + 8 : active.x - 8}
            y={MARGIN.top + 10}
            textAnchor={active.x < plotRight - 70 ? 'start' : 'end'}
          >
            {formatValue(active.value)}
            {unit} at {formatTime(active.time, spansMoreThanADay)}
          </text>
        </g>
      )}
    </svg>
  );
}

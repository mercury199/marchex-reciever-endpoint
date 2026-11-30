// Small hand-rolled inline-SVG charts - no charting library dependency. Good
// enough for the Dashboard/Numbers tabs' stat visuals without needing to stop
// and get a new-dependency approval for something CSS/SVG can already do.

import { useState } from "react";

const BAR_COLOR = "#2563eb";
const BAR_COLOR_MUTED = "#93c5fd";
const AXIS_COLOR = "#9ca3af";
const GRID_COLOR = "#e5e7eb";

/** Rounds a step size up to a "nice" 1/2/5 * 10^n value for readable axis ticks. */
function niceStep(rawStep: number): number {
  if (rawStep <= 0) return 1;
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / Math.pow(10, exponent);
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return niceFraction * Math.pow(10, exponent);
}

/** Picks axis ticks (including 0 and a rounded-up max) for a value range. */
function computeTicks(maxValue: number, tickCount = 4): { niceMax: number; ticks: number[] } {
  if (maxValue <= 0) return { niceMax: 1, ticks: [0, 1] };
  let step = niceStep(maxValue / tickCount);
  let niceMax = step * tickCount;
  while (niceMax < maxValue) {
    step = niceStep(step + step * 0.5);
    niceMax = step * tickCount;
  }
  return { niceMax, ticks: Array.from({ length: tickCount + 1 }, (_, i) => step * i) };
}

interface TooltipState {
  x: number;
  y: number;
  label: string;
  value: string;
}

/** Floating value callout positioned (by percentage) over a chart's SVG viewBox. */
function ChartTooltip({ tooltip, width, height }: { tooltip: TooltipState | null; width: number; height: number }) {
  if (!tooltip) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: `${(tooltip.x / width) * 100}%`,
        top: `${(tooltip.y / height) * 100}%`,
        transform: "translate(-50%, -100%)",
        marginTop: -6,
        background: "#111827",
        color: "#fff",
        padding: "4px 8px",
        borderRadius: 4,
        fontSize: 12,
        whiteSpace: "nowrap",
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      <strong>{tooltip.value}</strong>
      <div style={{ fontSize: 10, opacity: 0.8 }}>{tooltip.label}</div>
    </div>
  );
}

export function BarChart({
  data,
  width = 560,
  height = 160,
  color = BAR_COLOR,
  formatLabel,
}: {
  data: { label: string; value: number }[];
  width?: number;
  height?: number;
  color?: string;
  formatLabel?: (label: string) => string;
}) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  if (data.length === 0) return <p className="hint">No data for these filters.</p>;

  const leftMargin = 34;
  const bottomMargin = 24;
  const topMargin = 6;
  const chartHeight = height - bottomMargin - topMargin;
  const chartWidth = width - leftMargin;
  const max = Math.max(1, ...data.map((d) => d.value));
  const { niceMax, ticks } = computeTicks(max);
  const barWidth = chartWidth / data.length;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ maxWidth: width }} role="img">
        {ticks.map((t) => {
          const y = topMargin + chartHeight - (t / niceMax) * chartHeight;
          return (
            <g key={t}>
              <line x1={leftMargin} y1={y} x2={width} y2={y} stroke={GRID_COLOR} strokeWidth={1} />
              <text x={leftMargin - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#777">
                {Math.round(t)}
              </text>
            </g>
          );
        })}
        <line x1={leftMargin} y1={topMargin} x2={leftMargin} y2={topMargin + chartHeight} stroke={AXIS_COLOR} strokeWidth={1} />
        <line
          x1={leftMargin}
          y1={topMargin + chartHeight}
          x2={width}
          y2={topMargin + chartHeight}
          stroke={AXIS_COLOR}
          strokeWidth={1}
        />
        {data.map((d, i) => {
          const barHeight = (d.value / niceMax) * chartHeight;
          const x = leftMargin + i * barWidth + barWidth * 0.15;
          const w = barWidth * 0.7;
          const y = topMargin + chartHeight - barHeight;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setTooltip({ x: x + w / 2, y, label: formatLabel ? formatLabel(d.label) : d.label, value: String(d.value) })}
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={x}
                y={topMargin}
                width={w}
                height={chartHeight}
                fill="transparent"
              />
              <rect x={x} y={y} width={w} height={Math.max(barHeight, d.value > 0 ? 2 : 0)} fill={color} />
              <text x={x + w / 2} y={topMargin + chartHeight + 14} textAnchor="middle" fontSize="9" fill="#555">
                {formatLabel ? formatLabel(d.label) : d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ChartTooltip tooltip={tooltip} width={width} height={height} />
    </div>
  );
}

export function LineChart({
  data,
  width = 560,
  height = 160,
  color = BAR_COLOR,
}: {
  data: { label: string; value: number }[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  if (data.length === 0) return <p className="hint">No data for these filters.</p>;

  const leftMargin = 34;
  const bottomMargin = 24;
  const topMargin = 6;
  const chartHeight = height - bottomMargin - topMargin;
  const chartWidth = width - leftMargin;
  const max = Math.max(1, ...data.map((d) => d.value));
  const { niceMax, ticks } = computeTicks(max);
  const stepX = data.length > 1 ? chartWidth / (data.length - 1) : 0;

  const points = data.map((d, i) => {
    const x = leftMargin + (data.length > 1 ? i * stepX : chartWidth / 2);
    const y = topMargin + chartHeight - (d.value / niceMax) * chartHeight;
    return { x, y, d };
  });
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  // Show at most ~8 x-axis labels so dense date ranges don't overlap.
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ maxWidth: width }} role="img">
        {ticks.map((t) => {
          const y = topMargin + chartHeight - (t / niceMax) * chartHeight;
          return (
            <g key={t}>
              <line x1={leftMargin} y1={y} x2={width} y2={y} stroke={GRID_COLOR} strokeWidth={1} />
              <text x={leftMargin - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#777">
                {Math.round(t)}
              </text>
            </g>
          );
        })}
        <line x1={leftMargin} y1={topMargin} x2={leftMargin} y2={topMargin + chartHeight} stroke={AXIS_COLOR} strokeWidth={1} />
        <line
          x1={leftMargin}
          y1={topMargin + chartHeight}
          x2={width}
          y2={topMargin + chartHeight}
          stroke={AXIS_COLOR}
          strokeWidth={1}
        />
        <path d={path} fill="none" stroke={color} strokeWidth={2} />
        {points.map((p, i) => (
          <g
            key={p.d.label}
            onMouseEnter={() => setTooltip({ x: p.x, y: p.y, label: p.d.label, value: String(p.d.value) })}
            onMouseLeave={() => setTooltip(null)}
          >
            <circle cx={p.x} cy={p.y} r={8} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={2.5} fill={color} />
            {i % labelEvery === 0 && (
              <text x={p.x} y={topMargin + chartHeight + 14} textAnchor="middle" fontSize="9" fill="#555">
                {p.d.label}
              </text>
            )}
          </g>
        ))}
      </svg>
      <ChartTooltip tooltip={tooltip} width={width} height={height} />
    </div>
  );
}

/** A single stacked horizontal bar showing a 2-way split (e.g. answered/missed, paid/organic). */
export function SplitBar({
  left,
  right,
  leftColor = BAR_COLOR,
  rightColor = "#e5e7eb",
}: {
  left: { label: string; value: number };
  right: { label: string; value: number };
  leftColor?: string;
  rightColor?: string;
}) {
  const [hovered, setHovered] = useState<"left" | "right" | null>(null);
  const total = left.value + right.value;
  const leftPercent = total > 0 ? (left.value / total) * 100 : 0;
  return (
    <div>
      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", height: 16, borderRadius: 4, overflow: "hidden", background: rightColor }}>
          <div
            style={{ width: `${leftPercent}%`, background: leftColor, cursor: "default" }}
            onMouseEnter={() => setHovered("left")}
            onMouseLeave={() => setHovered(null)}
          />
          <div
            style={{ flex: 1, cursor: "default" }}
            onMouseEnter={() => setHovered("right")}
            onMouseLeave={() => setHovered(null)}
          />
        </div>
        {hovered && (
          <div
            style={{
              position: "absolute",
              left: hovered === "left" ? `${leftPercent / 2}%` : `${leftPercent + (100 - leftPercent) / 2}%`,
              top: 0,
              transform: "translate(-50%, -100%)",
              marginTop: -6,
              background: "#111827",
              color: "#fff",
              padding: "4px 8px",
              borderRadius: 4,
              fontSize: 12,
              whiteSpace: "nowrap",
              pointerEvents: "none",
              zIndex: 10,
            }}
          >
            <strong>{hovered === "left" ? left.value : right.value}</strong>
            <div style={{ fontSize: 10, opacity: 0.8 }}>{hovered === "left" ? left.label : right.label}</div>
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 4, color: "#555" }}>
        <span>
          {left.label}: {left.value} ({leftPercent.toFixed(0)}%)
        </span>
        <span>
          {right.label}: {right.value} ({(100 - leftPercent).toFixed(0)}%)
        </span>
      </div>
    </div>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card" style={{ minWidth: 160 }}>
      <div style={{ fontSize: 12, color: "#666", textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: "#888" }}>{sub}</div>}
    </div>
  );
}

export { BAR_COLOR, BAR_COLOR_MUTED };

"use client";

import { useMemo, useRef, useState } from "react";
import { niceTicks } from "@/lib/intelligence/dataMath";
import { compact } from "@/lib/intelligence/insights";

// Two drawing sizes: the compact card and the wider chart inside a story band.
const SIZES = {
  sm: { W: 320, H: 132, PAD: { top: 8, right: 10, bottom: 18, left: 34 } },
  lg: { W: 520, H: 230, PAD: { top: 10, right: 12, bottom: 20, left: 40 } },
};
// The card's subject is drawn in the accent; the country it is compared with stays neutral.
const COLORS = ["var(--yi-gain)", "var(--yi-ink-3)"];

function LinesChart({ chart, label, size }) {
  const { W, H, PAD } = SIZES[size] || SIZES.sm;
  const { from, to, lines, unit } = chart;
  const years = useMemo(() => Array.from({ length: to - from + 1 }, (_, i) => from + i), [from, to]);
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  const max = Math.max(...lines.flatMap((l) => l.vals.filter((v) => v != null)), 0);
  const ticks = niceTicks(0, max || 1, 3);
  const top = ticks[ticks.length - 1];
  const x = (i) => PAD.left + (i / (years.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v) => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom);

  // A gap in the data breaks the line rather than being bridged.
  const path = (vals) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v == null) return void (pen = false);
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const last = years.length - 1;
  const at = hover ?? last;
  const readout = lines.map((l) => `${l.name} ${compact(l.vals[at])}`).join(" · ");

  function move(e) {
    const box = svgRef.current.getBoundingClientRect();
    const vx = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((vx - PAD.left) / (W - PAD.left - PAD.right)) * last);
    setHover(Math.max(0, Math.min(last, i)));
  }

  return (
    <figure className="yi-ichart">
      {lines.length > 1 ? (
        <ul className="yi-ichart__legend">
          {lines.map((l, i) => (
            <li key={l.iso}>
              <i style={{ background: COLORS[i] }} aria-hidden="true" />
              {l.name}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="yi-ichart__read" aria-live="off">
        <span className="yi-num">{years[at]}</span> · {readout} {unit}
      </p>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        onPointerMove={move}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--yi-rule)" strokeWidth="1" />
            <text x={PAD.left - 5} y={y(t) + 3} textAnchor="end" className="yi-ichart__tick">
              {compact(t)}
            </text>
          </g>
        ))}
        <text x={x(0)} y={H - 4} textAnchor="start" className="yi-ichart__tick">
          {from}
        </text>
        <text x={x(last)} y={H - 4} textAnchor="end" className="yi-ichart__tick">
          {to}
        </text>
        {hover != null ? <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--yi-ink-3)" strokeWidth="1" /> : null}
        {[...lines].reverse().map((l) => {
          const i = lines.indexOf(l);
          return <path key={l.iso} d={path(l.vals)} fill="none" stroke={COLORS[i]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />;
        })}
        {lines.map((l, i) =>
          l.vals[at] != null ? (
            <circle key={l.iso} cx={x(at)} cy={y(l.vals[at])} r="4" fill={COLORS[i]} stroke="var(--yi-raised)" strokeWidth="2" />
          ) : null
        )}
        <rect x={PAD.left} y={0} width={W - PAD.left - PAD.right} height={H} fill="transparent" />
      </svg>
    </figure>
  );
}

function SharesChart({ chart }) {
  const items = [...chart.items, ...(chart.rest > 0 ? [{ iso: "rest", name: "All other reporters", pct: chart.rest }] : [])];
  return (
    <ul className="yi-bars yi-ichart__shares">
      {items.map((item) => (
        <li key={item.iso} className={item.iso === "rest" ? "is-rest" : undefined}>
          <span title={item.name}>{item.name}</span>
          <span className="yi-num">{item.pct < 1 ? "<1" : Math.round(item.pct)}%</span>
          <span className="yi-bars__track" aria-hidden="true">
            <span className="yi-bars__fill" style={{ width: `${Math.max(1.5, item.pct)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function InsightChart({ chart, label, size = "sm" }) {
  if (chart?.type === "lines" && chart.lines?.length) return <LinesChart chart={chart} label={label} size={size} />;
  if (chart?.type === "shares" && chart.items?.length) return <SharesChart chart={chart} />;
  return null;
}

"use client";

import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./HomeIntelligence.module.css";

export default function WeeklyChart({ values, start, label, energy }) {
  const id = useId();
  const last = values.length - 1;
  const [index, setIndex] = useState(last);
  const step = energy ? 50 : 20;
  const max = step * Math.ceil(Math.max(...values) / step);
  const x = (i) => 100 * i / last;
  const y = (value) => 100 - 100 * value / max;
  const line = values.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(value).toFixed(2)}`).join(" ");
  const selected = `${values[index].toFixed(energy ? 0 : 1)}%`;

  function inspect(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const point = Math.round(last * (event.clientX - rect.left) / rect.width);
    setIndex(Math.max(0, Math.min(last, point)));
  }

  function stepYear(event) {
    const target = {
      ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1,
      Home: 0, End: last,
    }[event.key];
    if (typeof target !== "number") return;
    event.preventDefault();
    setIndex(Math.max(0, Math.min(last, target)));
  }

  return (
    <>
      <div className={styles.measure}>
        <span>{label}</span>
        <div className={styles.reading}>
          <button type="button" aria-label="Previous year" disabled={!index} onClick={() => setIndex(index - 1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span aria-live="polite" aria-atomic="true">{start + index} <strong>{selected}</strong></span>
          <button type="button" aria-label="Next year" disabled={index === last} onClick={() => setIndex(index + 1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        className={styles.plot}
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuemin={start}
        aria-valuemax={start + last}
        aria-valuenow={start + index}
        aria-valuetext={`${start + index}, ${selected}`}
        onPointerMove={inspect}
        onPointerDown={inspect}
        onKeyDown={stepYear}
      >
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((tick) => (
          <span className={styles.tick} key={tick} style={{ top: `${y(tick)}%` }} data-demand={tick === 100}>
            <span>{tick}%</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".23" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={`${line} L100 100 L0 100 Z`} fill={`url(#${id})`} />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className={styles.cursor} style={{ left: `${x(index)}%` }}>
          <span style={{ top: `${y(values[index])}%` }} />
        </span>
        {[0, Math.round(last / 4), Math.round(last / 2), Math.round(last * .75), last].map((i) => (
          <span key={i} className={styles.year} style={{ left: `${x(i)}%` }}>{start + i}</span>
        ))}
      </div>
    </>
  );
}

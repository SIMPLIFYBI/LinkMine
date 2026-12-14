"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import WorldMap from "@/app/intelligence/maps/WorldMap";
import { sequentialColor, sequentialGradient } from "@/lib/intelligence/frames";
import { compact, sourceLabel } from "@/lib/intelligence/insights";

const QUICK = 8; // commodities offered as one-click chips; the rest are in the list
const MODES = [
  ["production", "Production"],
  ["reserves", "Reserves"],
];

const pct = (s) => (s == null ? "" : s < 0.005 ? "<1%" : `${Math.round(s * 100)}%`);

// Log shading per selection, anchored at the 5th percentile so a few tiny producers do not wash out the map.
function scaleFor(values) {
  const vals = Object.values(values).filter((v) => v > 0).sort((a, b) => a - b);
  if (!vals.length) return null;
  const lo = vals[Math.floor(vals.length * 0.05)];
  const hi = vals[vals.length - 1];
  const span = Math.log10(hi) - Math.log10(lo) || 1;
  return { lo, hi, color: (v) => sequentialColor(Math.max(0.04, Math.min(1, (Math.log10(Math.max(v, lo)) - Math.log10(lo)) / span))) };
}

function title(c, mode) {
  const name = c.name.toLowerCase();
  return mode === "reserves" ? `Who holds the most ${name} reserves` : `Who ${c.verb} the most ${name}`;
}

export default function TopTenHero({ commodities, initialCode, initialMode, sourceNames }) {
  const start = Math.max(0, commodities.findIndex((c) => c.code === initialCode));
  const [index, setIndex] = useState(start);
  const [mode, setMode] = useState(initialMode === "reserves" ? "reserves" : "production");
  const [hover, setHover] = useState(null);

  const commodity = commodities[index];
  // Fall back to whichever side exists, so stepping through commodities never lands on an empty view.
  const shownMode = commodity[mode] ? mode : mode === "reserves" ? "production" : "reserves";
  const data = commodity[shownMode];
  const scale = useMemo(() => scaleFor(data.values), [data]);
  const ranks = useMemo(
    () => new Map(Object.entries(data.values).sort((a, b) => b[1] - a[1]).map(([iso], i) => [iso, i + 1])),
    [data]
  );
  const max = data.top[0]?.value || 1;

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("c", commodity.code);
    if (mode === "reserves") url.searchParams.set("m", "reserves");
    else url.searchParams.delete("m");
    window.history.replaceState(null, "", url);
  }, [commodity.code, mode]);

  function step(by) {
    setIndex((i) => (i + by + commodities.length) % commodities.length);
    setHover(null);
  }

  const hovered = hover ? { ...hover, value: data.values[hover.iso], rank: ranks.get(hover.iso) } : null;

  return (
    <section className="yi-hero" aria-labelledby="yi-hero-h">
      <div className="yi-hero__controls">
        <div className="yi-seg" role="group" aria-label="Commodity">
          {commodities.slice(0, QUICK).map((c, i) => (
            <button key={c.code} type="button" className="yi-btn" aria-pressed={i === index} onClick={() => { setIndex(i); setHover(null); }}>
              {c.name}
            </button>
          ))}
          <select
            className="yi-select"
            aria-label="All commodities"
            value={commodity.code}
            onChange={(e) => { setIndex(commodities.findIndex((c) => c.code === e.target.value)); setHover(null); }}
          >
            {commodities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="yi-seg" role="group" aria-label="Measure">
          {MODES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="yi-btn"
              aria-pressed={shownMode === key}
              disabled={!commodity[key]}
              title={!commodity[key] ? `No ${label.toLowerCase()} figures for ${commodity.name.toLowerCase()}` : undefined}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="yi-hero__head">
        <button type="button" className="yi-hero__step" onClick={() => step(-1)} aria-label="Previous commodity">
          ‹
        </button>
        <div>
          <p className="yi-kicker">
            Top 10 · {commodity.name} · {shownMode === "reserves" ? "reserves" : "production"}, {data.year}
          </p>
          <h2 className="yi-hero__title" id="yi-hero-h">
            {title(commodity, shownMode)}
          </h2>
        </div>
        <button type="button" className="yi-hero__step" onClick={() => step(1)} aria-label="Next commodity">
          ›
        </button>
      </div>

      <div className="yi-hero__body">
        <div className="yi-hero__map">
          <WorldMap
            values={data.values}
            colorFor={scale ? scale.color : () => "var(--yi-sunken)"}
            highlight={hover?.iso}
            onHover={(iso, name) => setHover(iso ? { iso, name } : null)}
            label={`${title(commodity, shownMode)}, ${data.year}`}
            idPrefix="hero"
          />
          <p className="yi-pick" role="status">
            {hovered ? (
              <>
                <strong>{hovered.name}</strong>:{" "}
                {hovered.value == null ? (
                  "no figure"
                ) : (
                  <span className="yi-num">
                    {compact(hovered.value)} {data.unit}, number {hovered.rank} of {data.reporting}
                  </span>
                )}
              </>
            ) : (
              "Hover a country or a row to compare."
            )}
          </p>
          {scale ? (
            <div className="yi-legend">
              <span className="yi-num">{compact(scale.lo)}</span>
              <span className="yi-legend__bar" style={{ background: sequentialGradient() }} aria-hidden="true" />
              <span className="yi-num">
                {compact(scale.hi)} {data.unit}
              </span>
              <span>log scale</span>
              <span>
                <i className="yi-legend__swatch" style={{ background: "var(--yi-sunken)" }} />
                no figure
              </span>
            </div>
          ) : null}
        </div>

        <ol className="yi-hero__list">
          {data.top.map((e) => (
            <li
              key={e.iso}
              className={hover?.iso === e.iso ? "is-on" : undefined}
              onMouseEnter={() => setHover({ iso: e.iso, name: e.name })}
              onMouseLeave={() => setHover(null)}
            >
              <span className="yi-hero__rank yi-num">{e.rank}</span>
              <span className="yi-hero__name">{e.name}</span>
              <span className="yi-num yi-hero__val">
                {compact(e.value)}
                <small>{pct(e.share)}</small>
              </span>
              <span className="yi-bars__track" aria-hidden="true">
                <span className="yi-bars__fill" style={{ width: `${Math.max(1.5, (e.value / max) * 100)}%` }} />
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="yi-fresh">
        {sourceLabel(data.source, sourceNames)}, {data.year}, in {data.unit}. Shares are of the {data.reporting} countries with a figure
        {shownMode === "reserves" ? " for both reserves and production" : ""}, not a world total. <Link href={data.href}>Explore the data</Link>
      </p>
    </section>
  );
}

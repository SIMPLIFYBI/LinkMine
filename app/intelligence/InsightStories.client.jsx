"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import InsightChart from "@/app/intelligence/InsightChart.client";
import { SECTOR_LABEL } from "@/lib/intelligence/dataMath";
import { isNew, sourceLabel } from "@/lib/intelligence/insights";

const PAGE = 8;
const ALSO = 4;

const fmtYears = (y) => (y >= 100 ? Math.round(y).toLocaleString("en-US") : y.toFixed(0));

function Story({ story, now, sourceNames }) {
  const { lead, cards, charts, context } = story;
  const fresh = cards.some((c) => isNew(c, now));
  const also = cards.filter((c) => c !== lead).slice(0, ALSO);
  const sources = [...new Set(cards.map((c) => sourceLabel(c.source_code, sourceNames)))].join(", ");
  const estimate = cards.some((c) => c.is_estimate);

  return (
    <section className="yi-story" id={`story-${story.key}`} aria-labelledby={`story-${story.key}-h`}>
      <div className="yi-story__text">
        <p className="yi-kicker">
          {SECTOR_LABEL[story.sector] || story.sector} · {story.name}
          {fresh ? <span className="yi-badge">New</span> : null}
        </p>
        <h3 className="yi-story__head" id={`story-${story.key}-h`}>
          {lead.headline}
        </h3>
        <p className="yi-story__dek">{lead.dek}</p>
        {context.reserves ? (
          <p className="yi-story__dek">
            {context.reserves.name} ranks {context.reserves.rank} of {context.reserves.of} countries for {story.name.toLowerCase()}{" "}
            reserves. At its current output they would last about{" "}
            <span className="yi-num">{fmtYears(context.reserves.years)}</span> years.
          </p>
        ) : null}
        {also.length ? (
          <>
            <p className="yi-story__also-h">Also in the data</p>
            <ul className="yi-story__also">
              {also.map((c) => (
                <li key={c.id}>
                  <Link href={c.explore_href}>{c.headline}</Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="yi-story__links">
          <Link href={lead.explore_href}>Explore the data</Link>
          {context.reserves ? <Link href={context.reserves.href}>Years of reserves left</Link> : null}
          {context.report ? <a href={context.report.href}>Read: {context.report.title}</a> : null}
        </p>
        <p className="yi-fresh">
          {sources}, {lead.data_year}
          {estimate ? ". The latest EIA year is a publisher estimate." : "."}
        </p>
      </div>

      <div className="yi-story__charts">
        {charts.map((c) => (
          <figure key={c.id} className="yi-story__chart">
            {c !== lead ? <figcaption>{c.headline}</figcaption> : null}
            <InsightChart chart={c.chart} label={c.headline} size="lg" />
          </figure>
        ))}
      </div>
    </section>
  );
}

// `now` comes from the server so "New" badges match between server and browser renders.
export default function InsightStories({ stories, now, sourceNames }) {
  const [shown, setShown] = useState(PAGE);

  // A link from the "what's new" line may point at a story further down than the first page.
  useEffect(() => {
    function reveal() {
      const key = window.location.hash.replace(/^#story-/, "");
      const i = stories.findIndex((s) => s.key === key);
      if (i < 0) return;
      setShown((n) => Math.max(n, i + 1));
      requestAnimationFrame(() => document.getElementById(`story-${key}`)?.scrollIntoView({ block: "start" }));
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [stories]);

  return (
    <>
      <div className="yi-stories">
        {stories.slice(0, shown).map((story) => (
          <Story key={story.key} story={story} now={now} sourceNames={sourceNames} />
        ))}
      </div>
      {shown < stories.length ? (
        <p className="yi-feed__more">
          <button type="button" className="yi-btn" onClick={() => setShown((n) => n + PAGE)}>
            Show more stories ({stories.length - shown} left)
          </button>
        </p>
      ) : null}
    </>
  );
}

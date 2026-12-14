// Pure helpers for the insight feed. Cards come from published.insight (see db/intelligence/migrations).

export const NEW_WINDOW_DAYS = 14;

// Short publisher names for the card footer; anything else falls back to the source catalogue name.
const SHORT_SOURCE = { M3: "BGS", M15: "USGS", E1: "US EIA", W1: "World Bank" };

export function sourceLabel(code, names = {}) {
  return SHORT_SOURCE[code] || names[code] || code;
}

export function isNew(card, now = Date.now(), days = NEW_WINDOW_DAYS) {
  return now - new Date(card.first_seen_at).getTime() < days * 86400000;
}

export const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// Reports that tell the long version of a commodity's story.
export const REPORT_FOR = {
  AL: "bauxite-to-aluminium",
  ALUMINA: "bauxite-to-aluminium",
  ALUMINUM: "bauxite-to-aluminium",
  26: "australia-qatar-gas",
  57: "energy-flip",
};

// "refined copper production" -> "Copper"; "solar power" -> "Solar power".
export function storyName(topic) {
  const t = topic.replace(/^refined /, "").replace(/ (mining|smelting|production)$/, "");
  return capitalise(t);
}

// One story per commodity: its cards, strongest first. A story's charts come from its cards: the best line chart
// and, where there is one, the share chart. The best power and oil-and-gas stories are lifted into the first screens
// so a mining-heavy catalogue does not bury them.
export function groupStories(cards, lift = 5) {
  const byCode = new Map();
  for (const c of cards) {
    if (!byCode.has(c.commodity_code)) byCode.set(c.commodity_code, []);
    byCode.get(c.commodity_code).push(c);
  }
  const stories = [...byCode.entries()].map(([code, list]) => {
    list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.score - a.score);
    const lead = list[0];
    const lines = list.find((c) => c.chart?.type === "lines");
    const shares = list.find((c) => c.chart?.type === "shares");
    const charts = [lines, shares].filter(Boolean);
    if (charts.length < 2) charts.push(...list.filter((c) => c.chart?.type === "lines" && c !== lines).slice(0, 2 - charts.length));
    return {
      key: code,
      sector: lead.sector,
      name: storyName(lead.topic),
      lead,
      cards: list,
      charts,
      pinned: list.some((c) => c.pinned),
      // A story with several findings is richer than its best card alone.
      score: lead.score + Math.min(list.length - 1, 3) * 3,
      firstSeen: list.reduce((m, c) => (c.first_seen_at > m ? c.first_seen_at : m), ""),
    };
  });
  stories.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.score - a.score);
  for (const sector of ["power", "petroleum"]) {
    const i = stories.findIndex((s) => s.sector === sector);
    if (i > lift) stories.splice(lift - (sector === "power" ? 2 : 0), 0, stories.splice(i, 1)[0]);
  }
  return stories;
}

// The latest year each publisher's cards are based on, for the "what's new" line when nothing is new yet.
export function latestBySource(cards) {
  const out = {};
  for (const c of cards) {
    const prev = out[c.source_code];
    if (!prev || c.data_year > prev.year) out[c.source_code] = { year: c.data_year, estimate: c.is_estimate };
  }
  return out;
}

// Compact numbers for chart readouts: 1.6 M, 74 k, 389.
export function compact(v) {
  if (v == null) return "–";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(a >= 1e10 ? 0 : 1)} bn`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(a >= 1e7 ? 0 : 1)} M`;
  if (a >= 1e4) return `${Math.round(v / 1e3)} k`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(1)} k`;
  if (a >= 10) return String(Math.round(v));
  return v.toFixed(1);
}

// Builds the Discover hero: for each commodity, every country's latest production and reserves, ranked.
// Series choice mirrors published.refresh_insights(): one series per commodity, the one covering the most countries.
import { shortCountry } from "./countries";

const POWER = ["SOLAR", "WIND", "HYDRO", "NUCLEAR"];
const SKIP_MINING = new Set(["NAT_GAS", "CRUDE_OIL"]);

// Commodities shown first, in this order. Everything else follows alphabetically.
const FEATURED = ["CU", "LI", "NI", "CO", "AU", "FE", "AL", "U3O8", "GRAPHITE", "57", "26", "COAL_ALL", "SOLAR", "WIND"];

const NAME = {
  57: "Crude oil",
  26: "Natural gas",
  COAL_ALL: "Coal",
  SOLAR: "Solar power",
  WIND: "Wind power",
  HYDRO: "Hydropower",
  NUCLEAR: "Nuclear power",
  U3O8: "Uranium",
  TI_MIN_CONC: "Titanium minerals",
  IRON_STEEL: "Steel",
  AMMONIA: "Ammonia",
  DIAMOND_IND: "Industrial diamonds",
  REE_TREO: "Rare earths",
};

// The verb for the hero title: "Who mines the most copper", "Who generates the most solar power".
const verbFor = (s) =>
  s.sector === "power" ? "generates" : s.sector === "mining" && /stage=mine|^mine production/i.test(s.basis || "") ? "mines" : "produces";

// Factor to a display base unit, and its label. Mirrors published.qty_scale().
export function qtyScale(unit) {
  const factor =
    ["thousand metric tons", "1000 metric tons", "thousand metric dry tons", "thousands of carats"].includes(unit) ? 1e3
    : ["million metric tons", "million carats", "million cubic meters", "million cubic metres"].includes(unit) ? 1e6
    : ["kilograms", "kilograms (metal content)"].includes(unit) ? 1e-3
    : unit === "thousand barrels per day" ? 1e3
    : 1;
  const label =
    /^(tonnes|metric tons|thousand metric|1000 metric|million metric|kilograms)/i.test(unit) ? "tonnes"
    : /carats/i.test(unit) ? "carats"
    : /^million cubic/i.test(unit) ? "cubic metres"
    : unit === "thousand barrels per day" ? "barrels a day"
    : unit === "billion cubic meters" ? "billion cubic metres"
    : unit === "billion kilowatthours" ? "TWh"
    : unit;
  return { factor, label };
}

const cleanName = (code, name) => NAME[code] || name.replace(/\s*\([^)]*\)/g, "");

function eligible(f) {
  if (!f.share_ok || f.is_group || f.year_to < 2022 || f.countries < 8) return false;
  if (f.sector === "mining") return f.measure === "production" && !SKIP_MINING.has(f.commodity_code) && !/stage=(smelter|refinery)/.test(f.basis || "");
  if (f.sector === "petroleum") return f.measure === "production" && ["57", "26"].includes(f.commodity_code);
  if (f.sector === "power") return f.measure === "net_generation" && POWER.includes(f.commodity_code);
  return false;
}

// The production series to rank, one per commodity.
export function pickProductionSeries(facet) {
  const best = new Map();
  for (const f of facet.filter(eligible)) {
    const prev = best.get(f.commodity_code);
    if (!prev || f.countries > prev.countries || (f.countries === prev.countries && f.year_to > prev.year_to)) best.set(f.commodity_code, f);
  }
  return [...best.values()];
}

function ranked(entries, total) {
  return entries
    .sort((a, b) => b.value - a.value)
    .map((e, i) => ({ ...e, rank: i + 1, share: total > 0 ? e.value / total : null }));
}

// The latest year at least 8 countries report, with no more than a fifth of the year before's reporters missing.
function latestYear(rows) {
  const counts = new Map();
  for (const r of rows) r.years.forEach((y, i) => r.vals[i] > 0 && counts.set(y, (counts.get(y) || 0) + 1));
  const years = [...counts.keys()].sort((a, b) => b - a);
  return years.find((y) => counts.get(y) >= 8 && counts.get(y) >= 0.8 * (counts.get(y - 1) || 0)) ?? null;
}

function production(series, rows) {
  const year = latestYear(rows);
  if (year == null || year < 2022) return null;
  const { factor, label } = qtyScale(series.unit);
  const entries = [];
  for (const r of rows) {
    const i = r.years.indexOf(year);
    const v = i < 0 ? null : Number(r.vals[i]);
    if (v > 0) entries.push({ iso: r.iso_alpha3, name: shortCountry(r.country_name), value: v * factor });
  }
  const total = entries.reduce((s, e) => s + e.value, 0);
  const list = ranked(entries, total);
  return {
    year,
    unit: label,
    source: series.source_code,
    href: `/intelligence/data?k=${series.series_key}`,
    reporting: list.length,
    top: list.slice(0, 10),
    values: Object.fromEntries(list.map((e) => [e.iso, e.value])),
  };
}

function reserves(code, rows) {
  const mine = rows.filter((r) => r.commodity_code === code && r.reserves_t > 0);
  if (mine.length < 3) return null;
  const year = Math.max(...mine.map((r) => r.reserve_year));
  const entries = mine.map((r) => ({ iso: r.iso_alpha3, name: shortCountry(r.country_name), value: Number(r.reserves_t), years: r.years_remaining }));
  const total = entries.reduce((s, e) => s + e.value, 0);
  const list = ranked(entries, total);
  return {
    year,
    unit: "tonnes",
    source: mine[0].reserve_source_code,
    href: `/intelligence/reserves?c=${code}`,
    reporting: list.length,
    top: list.slice(0, 10),
    values: Object.fromEntries(list.map((e) => [e.iso, e.value])),
  };
}

// `rowsBySeries`: published.series rows keyed by series_key. `reserveRows`: published.reserves_to_production rows.
export function buildTopTens(facet, rowsBySeries, reserveRows) {
  const out = new Map();
  for (const s of pickProductionSeries(facet)) {
    const prod = production(s, rowsBySeries.get(s.series_key) || []);
    if (prod) out.set(s.commodity_code, { code: s.commodity_code, name: cleanName(s.commodity_code, s.commodity_name), sector: s.sector, verb: verbFor(s), production: prod, reserves: null });
  }
  const reserveNames = new Map(reserveRows.map((r) => [r.commodity_code, r.commodity_name]));
  for (const [code, name] of reserveNames) {
    const res = reserves(code, reserveRows);
    if (!res) continue;
    if (out.has(code)) out.get(code).reserves = res;
    else out.set(code, { code, name: cleanName(code, name), sector: "mining", verb: "produces", production: null, reserves: res });
  }
  const rank = (c) => (FEATURED.includes(c.code) ? FEATURED.indexOf(c.code) : FEATURED.length);
  return [...out.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

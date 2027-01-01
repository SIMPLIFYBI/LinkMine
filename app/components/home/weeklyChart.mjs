// Small snapshots of the plotted series in the published reports. The homepage
// tests compare each point with the source so corrections can't go unnoticed.
// The Handover uses centred three-year averages, the last centred on 2023.
const mining = [
  {
    country: "Kazakhstan", commodity: "Uranium", code: "U3O8",
    title: "Kazakhstan’s share of uranium mining more than quadrupled",
    detail: "Kazakhstan’s share of reported uranium output grew from 8.6% in 2003 to 39.2% in 2023. It peaked at 42.5% in 2021.",
    values: [5.2, 3.8, 3.2, 3.5, 4.2, 5.1, 6.1, 7.5, 8.6, 9.6, 11, 13.3, 16.3, 21, 26.7, 32.3, 35.2, 36.8, 38.4, 39.4, 39.8, 39, 39.2, 40.1, 40.5, 42.4, 42.5, 41.8, 39.2],
  },
  {
    country: "Indonesia", commodity: "Nickel", code: "NI",
    title: "Indonesia mined more than half of all reported nickel",
    detail: "Indonesia’s share of reported nickel output fell to 8.8% in 2015. Eight years later, it had climbed to 55%.",
    values: [8.6, 7.7, 7.1, 7, 7.5, 8, 8.5, 9.4, 10.2, 10.5, 10.9, 12.6, 13.9, 14.7, 15.9, 19.7, 27.4, 35.6, 29.9, 19.7, 8.8, 11.9, 19.5, 29.5, 33.7, 36.3, 38.9, 47.2, 55],
  },
  {
    country: "DR Congo", commodity: "Cobalt", code: "CO",
    title: "DR Congo more than doubled its share of cobalt mining",
    detail: "In 2003, DR Congo accounted for 33.5% of reported cobalt mine output. By 2023 its share had reached 71.1%.",
    values: [14.4, 14.2, 14.6, 16.2, 18.5, 22.3, 26.2, 29.7, 33.5, 37, 40.9, 38.3, 41.9, 49, 62.4, 67.9, 67.6, 62.5, 57.7, 55.8, 54.7, 57.2, 61.7, 66.1, 67.7, 67.2, 68.6, 69.4, 71.1],
  },
];

// The Energy Flip is annual. Omit the publisher's partial-year 2025 estimate.
const energy = [
  {
    country: "Brazil", commodity: "Oil", map: "oil",
    title: "Brazil’s oil supply pulled ahead of demand",
    detail: "Brazil produced 49% as much oil and liquid fuel as it consumed in 1990. Production stayed above demand from 2015 through 2024, when it reached 131% of consumption.",
    values: [49, 56, 54, 42, 41, 39, 42, 42, 47, 52, 58, 61, 69, 73, 73, 78, 82, 78, 94, 98, 100, 96, 91, 89, 94, 101, 108, 111, 115, 122, 134, 124, 126, 136, 131],
  },
  {
    country: "United States", commodity: "Gas", map: "gas",
    title: "US gas production overtook demand in 2017",
    detail: "The United States produced 97% as much natural gas as it consumed in 2016. By 2024, output exceeded domestic demand by 14%.",
    values: [93, 90, 88, 87, 89, 84, 83, 83, 86, 84, 82, 88, 82, 86, 83, 82, 85, 83, 87, 90, 88, 94, 94, 93, 97, 99, 97, 101, 102, 109, 110, 113, 112, 116, 114],
  },
  {
    country: "United Kingdom", commodity: "Gas", map: "gas",
    title: "UK gas output fell below half of domestic demand",
    detail: "The UK produced 13% more natural gas than it consumed in 2000. In 2024, domestic production covered just 49% of demand.",
    values: [85, 90, 91, 96, 97, 99, 100, 101, 102, 107, 113, 111, 108, 108, 97, 92, 88, 79, 74, 67, 60, 58, 53, 50, 53, 56, 52, 53, 51, 51, 53, 43, 52, 53, 49],
  },
];

export function weeklyChart(market, week) {
  const useEnergy = market === "oil_gas" || (market === "both" && week % 2 !== 0);
  const pool = useEnergy ? energy : mining;
  const slot = market === "both" ? Math.floor(week / 2) : week;
  const chart = pool[slot % pool.length];
  return {
    ...chart,
    start: useEnergy ? 1990 : 1995,
    metric: useEnergy ? "Production as a share of domestic demand" : "Share of reported mine output",
    method: useEnergy ? "Annual figures" : "Three-year averages centred on each year",
    source: useEnergy ? "E1" : "M3",
    report: useEnergy ? "energy-flip" : "the-handover",
    href: useEnergy ? `/intelligence?map=${chart.map}#maps-over-time` : `/intelligence?c=${chart.code}`,
  };
}

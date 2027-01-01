import assert from "node:assert/strict";
import test from "node:test";
import { buildHomeCategories, categoryWeight, featuredCategories, visibleCategories } from "../lib/homeCategories.mjs";

const marketRows = (market, length) => Array.from({ length }, (_, n) => ({
  id: market + n, market, consultants: length - n, tools: n < 2 ? 1 : 0, jobs: 0,
}));
const mining = marketRows("mining", 9);
const oil = marketRows("oil_gas", 9);
const empty = { id: "empty", market: "oil_gas", consultants: 0, tools: 0, jobs: 0 };

test("weekly categories favour coverage, account for jobs and make room for every populated topic", () => {
  const basic = { consultants: 1, tools: 0, jobs: 0 };
  assert.ok(categoryWeight({ ...basic, tools: 1 }) > categoryWeight({ ...basic, consultants: 70 }));
  assert.ok(categoryWeight({ ...basic, jobs: 1 }) > categoryWeight(basic));
  const catalogue = [...mining, ...oil, empty];
  const seen = new Set();
  for (let week = 0; week < 7; week++) {
    const picks = featuredCategories(catalogue, week);
    assert.deepEqual(picks, featuredCategories([...catalogue].reverse(), week));
    assert.equal(picks.length, 6);
    assert.equal(picks.filter(row => row.market === "mining").length, 3);
    assert.equal(picks.filter(row => row.tools && row.consultants).length, 4);
    assert.ok(!picks.includes(empty));
    picks.forEach(row => seen.add(row.id));
  }
  assert.equal(seen.size, 18);
  assert.notDeepEqual(featuredCategories(mining, 0), featuredCategories(mining, 1));
  assert.equal(featuredCategories(mining, 1).length, 6);
});

test("a sparse market lends slots, and stored choices replace a shortcut in their own sector", () => {
  const single = featuredCategories([...mining, oil[0]], 0);
  assert.equal(single.filter(row => row.market === "mining").length, 5);
  assert.equal(single.length, 6);
  assert.deepEqual(featuredCategories([], 0), []);
  assert.equal(featuredCategories([mining[0], empty], 0).length, 2);
  const picks = featuredCategories([...mining, ...oil], 0);
  assert.equal(visibleCategories(picks, picks[0]), picks);
  const chosen = visibleCategories(picks, oil[8]);
  assert.equal(chosen.length, 6);
  assert.equal(chosen.filter(row => row.market === "oil_gas").length, 3);
  assert.ok(chosen.includes(oil[8]));
  assert.ok(!picks.includes(oil[8]));
});

test("live categories use matching profiles, market-appropriate tools and current jobs without losing new categories", () => {
  const directory = [
    { id: 10, slug: "exploration-geology", name: "Exploration & Geology", market: "mining" },
    { id: 20, slug: "new", name: "New category", market: "oil_gas" },
    { id: 30, slug: "new", name: "New category", market: "mining" },
  ];
  const rows = buildHomeCategories({
    market: "both", week: 0, directory,
    people: [
      { display_name: "Geologist", categories: [10, 20], path: "/consultants/geo" },
      { display_name: "Other", categories: [20], path: "/consultants/other" },
    ],
    tools: [
      { id: 1, categorySlug: "geology", markets: ["mining"], title: "Core logger" },
      { id: 2, categorySlug: "geology", markets: ["oil_gas"], title: "Reservoir tool" },
    ],
    jobs: [
      { id: 3, category: { slug: "new", market: "oil_gas" }, title: "Exploration lead" },
    ],
  });
  assert.equal(rows.length, 3);
  const exploration = rows.find(row => row.id === "exploration");
  assert.equal(exploration.name, directory[0].name);
  assert.equal(exploration.consultants, 1);
  assert.equal(exploration.tools, 1);
  assert.equal(exploration.jobs, 0);
  assert.equal(exploration.cards[0].href, "/vault/1");
  assert.equal(exploration.cards[1].href, "/consultants/geo");
  const newOil = rows.find(row => row.id === "oil_gas:new");
  assert.equal(newOil.consultants, 2);
  assert.equal(newOil.href, "/consultants?market=oil-gas&category=new");
  assert.equal(newOil.job.href, "/jobs/3");
  const newMining = rows.find(row => row.id === "mining:new");
  assert.equal(newMining.jobs, 0);
  assert.equal(newMining.consultants, 0);
  assert.equal(newMining.cards[0].type, "Directory");
});

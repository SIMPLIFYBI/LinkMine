import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { weeklyChart } from "../app/components/home/weeklyChart.mjs";

function reportData(slug, id) {
  const html = readFileSync(new URL(`../app/reports/${slug}.html`, import.meta.url), "utf8");
  return JSON.parse(html.split(`<script id="${id}" type="application/json">`)[1].split("</script>")[0]);
}

test("the combined market alternates sectors and covers both rotations", () => {
  const titles = new Set();
  for (let week = 0; week < 6; week++) {
    const chart = weeklyChart("both", week);
    assert.deepEqual(chart, weeklyChart(week % 2 ? "oil_gas" : "mining", Math.floor(week / 2)));
    titles.add(chart.title);
  }
  assert.equal(titles.size, 6);
  assert.deepEqual(weeklyChart("both", 6), weeklyChart("both", 0));
});

test("mining points match The Handover's centred averages", () => {
  const data = reportData("the-handover", "data");
  for (let week = 0; week < 3; week++) {
    const chart = weeklyChart("mining", week);
    const row = data.series.find(r => r.m === chart.commodity && r.mv === chart.country);
    assert.deepEqual(chart.values, row.s);
    assert.equal(chart.start, 1995);
    assert.equal(chart.start + chart.values.length - 1, 2023);
  }
});

test("oil and gas points match The Energy Flip through the last complete year", () => {
  const data = reportData("energy-flip", "flips");
  for (let week = 0; week < 3; week++) {
    const chart = weeklyChart("oil_gas", week);
    const row = data.find(r => r.c === chart.country && r.f === chart.map);
    assert.equal(chart.start + chart.values.length - 1, 2024);
    chart.values.forEach((value, index) => {
      assert.equal(value, row.v[row.yr.indexOf(chart.start + index)]);
    });
  }
});

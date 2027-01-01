import assert from "node:assert/strict";
import test from "node:test";
import {
  directoryPath, findHomeMatches, homeProjects, homeSearchIndex, matchesProject, submitHomeSearch,
} from "../lib/homeProjects.mjs";
import { isDiscoveryHome } from "../lib/homeVersion.mjs";

const projects = homeProjects("both");

test("the combined view includes each market's projects once, each with a scoped specialist link", () => {
  const ids = new Set(projects.map(p => p.id));
  assert.equal(ids.size, projects.length);
  for (const market of ["mining", "oil_gas"]) {
    const subset = homeProjects(market);
    assert.ok(subset.length > 0);
    assert.deepEqual(subset, projects.filter(p => p.market === market));
    for (const project of subset) {
      assert.ok(project.specialty);
      assert.ok(project.category || project.service);
      assert.ok(ids.delete(project.id));
    }
  }
  assert.equal(ids.size, 0);
});

test("job recommendations match a category, service or relevant title without requiring all three", () => {
  const planning = projects.find(p => p.id === "planning");
  const drilling = projects.find(p => p.id === "drilling");
  const integrity = projects.find(p => p.id === "integrity");
  assert.ok(matchesProject({ title: "Engineer", category: { slug: "mining-engineering-planning" } }, planning));
  assert.ok(matchesProject({ title: "Engineer", service: { slug: "mine-planning-drill-blast-engineering" } }, drilling));
  assert.ok(matchesProject({ title: "Senior CORROSION engineer", service: null }, integrity));
  assert.equal(matchesProject({ title: "Financial analyst", category: null, service: null }, drilling), false);
  assert.equal(matchesProject({ title: "Engineer", category: { slug: planning.category } }, integrity), false);
});

test("directory URLs preserve market, encode free text and prefer service over category over text", () => {
  assert.equal(directoryPath("oil_gas", { service: "wells", category: "assets", q: "other" }),
    "/consultants?market=oil-gas&service=wells");
  assert.equal(directoryPath("mining", { category: "planning", q: "other" }),
    "/consultants?market=mining&category=planning");
  assert.equal(directoryPath("both", { q: "  R&D + safety  " }), "/consultants?market=both&q=R%26D+%2B+safety");
  assert.equal(directoryPath("both", { q: " " }), "/consultants?market=both");
});

test("same-named services in both markets keep distinct labels and destinations", () => {
  const groups = ["mining", "oil_gas"].map(market => ({
    market, name: "Safety", slug: "safety", services: [{ name: "Risk review", slug: "risk" }],
  }));
  const index = homeSearchIndex("both", groups, [], [], []);
  assert.deepEqual(findHomeMatches(index, "risk").map(r => [r.type, r.href]), [
    ["Service · Mining", "/consultants?market=mining&service=risk"],
    ["Service · Oil & gas", "/consultants?market=oil-gas&service=risk"],
  ]);
  assert.equal(findHomeMatches(index, "safety")[1].href, "/consultants?market=oil-gas&category=safety");
});

test("search skips blank titles and matches accents, reordered words and secondary keywords", () => {
  const index = homeSearchIndex("mining", [], [
    { id: "a", title: "Core tracker", category: "Geology" },
    { id: "b", title: "  ", category: "Geology" },
  ], [
    { display_name: null, headline: "Geology" },
    { display_name: "Géospatial Québec", path: "/consultants/geo", headline: "Hydrology" },
    { display_name: "West", path: "/consultants/west", headline: null },
  ], []);
  assert.equal(index.length, 3);
  assert.equal(findHomeMatches(index, "QUEBEC geospatial")[0].href, "/consultants/geo");
  assert.equal(findHomeMatches(index, "hydrology québec")[0].href, "/consultants/geo");
  assert.equal(findHomeMatches(index, "geology core")[0].href, "/vault/a");
  assert.deepEqual(findHomeMatches(index, "geology hydrology"), []);
  assert.deepEqual(findHomeMatches(index, " & and - "), []);
});

test("exact titles outrank prefixes, other title matches and keywords in the five suggestions", () => {
  const tools = ["Alpha", "Beta", "Gamma", "Open pit", "Pit design", "Pit"].map((title, id) => ({
    title, id, category: "Pit",
  }));
  const index = homeSearchIndex("mining", [], tools, [], []);
  assert.deepEqual(findHomeMatches(index, "pit").map(r => r.title),
    ["Pit", "Pit design", "Open pit", "Alpha", "Beta"]);
});

test("submit uses a visible selection or exact match and falls back to free text after Escape", () => {
  const index = homeSearchIndex("mining", [], [], [], homeProjects("mining"));
  const choices = [...findHomeMatches(index, "drill"), { href: "/vault/resources?q=drill" }];
  assert.equal(submitHomeSearch(choices, -1, true, "drill"), undefined);
  assert.equal(submitHomeSearch(choices, -1, true, "DRILL and blast").project, "drilling");
  assert.equal(submitHomeSearch(choices, 1, true, "drill"), choices[1]);
  assert.equal(submitHomeSearch(choices, -1, false, "Drill & blast"), undefined);
  assert.equal(submitHomeSearch(choices, 1, false, "drill"), undefined);
});

test("local comparison URLs can override either default, production always honours the build flag", t => {
  for (const key of ["NODE_ENV", "NEXT_PUBLIC_YOUMINE_HOME"]) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  for (const classic of [false, true]) {
    if (classic) process.env.NEXT_PUBLIC_YOUMINE_HOME = "classic";
    else delete process.env.NEXT_PUBLIC_YOUMINE_HOME;
    process.env.NODE_ENV = "production";
    for (const version of [undefined, "classic", "new"]) assert.equal(isDiscoveryHome(version), !classic);
    process.env.NODE_ENV = "development";
    assert.equal(isDiscoveryHome("classic"), false);
    assert.equal(isDiscoveryHome("new"), true);
    assert.equal(isDiscoveryHome(), !classic);
  }
});

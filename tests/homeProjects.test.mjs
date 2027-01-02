import assert from "node:assert/strict";
import test from "node:test";
import {
  directoryPath, homeSearchResults, homeProjects, homeSearchIndex, matchesProject, submitHomeSearch,
} from "../lib/homeProjects.mjs";
import { isDiscoveryHome } from "../lib/homeVersion.mjs";

const projects = homeProjects("both");
const findHomeMatches = (index, term) => homeSearchResults(index, term, "both").suggestions;

test("the combined view includes each market's projects once, each with a scoped specialist link", () => {
  const ids = new Set(projects.map(p => p.id));
  assert.equal(ids.size, projects.length);
  for (const market of ["mining", "oil_gas"]) {
    const subset = homeProjects(market);
    assert.equal(subset.length, 9);
    assert.deepEqual(subset, projects.filter(p => p.market === market));
    for (const project of subset) {
      assert.ok(project.specialty);
      assert.ok(project.category);
      assert.ok(ids.delete(project.id));
    }
  }
  assert.equal(ids.size, 0);
});

test("job recommendations use categories first and fall back to titles for uncategorised jobs", () => {
  const planning = projects.find(p => p.id === "planning");
  const drilling = projects.find(p => p.id === "drilling");
  const integrity = projects.find(p => p.id === "integrity");
  assert.ok(matchesProject({ title: "Engineer", category: { slug: "mining-engineering-planning" } }, planning));
  assert.ok(matchesProject({ title: "Drilling supervisor" }, drilling));
  assert.equal(matchesProject({ title: "Drilling supervisor", category: { market: "oil_gas" } }, drilling), false);
  assert.equal(matchesProject({ title: "Drilling supervisor", category: { slug: planning.category } }, drilling), false);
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

test("Vault and directory results remain available when one source dominates the suggestions", () => {
  const services = Array.from({ length: 7 }, (_, i) => ({ name: "Drill service " + i, slug: "d" + i }));
  const categories = [{ name: "Safety", slug: "safety", services }];
  const tools = [
    { id: 1, title: "Field platform", summary: "For drill crews" },
    { id: 2, title: "Survey calculator", category: "Drilling" },
  ];
  const index = homeSearchIndex("mining", categories, tools, [], homeProjects("mining"));
  const { suggestions, groups } = homeSearchResults(index, "drill", "mining");
  assert.equal(suggestions.length, 5);
  assert.equal(suggestions[0].project, "drilling");
  assert.equal(suggestions.at(-1).href, "/vault/2");
  assert.deepEqual(groups[0].rows.map(row => row.href), ["/vault/2", "/vault/1"]);
  assert.equal(groups[1].rows.length, 3);
  assert.ok(groups[1].rows.every(row => row.href.startsWith("/consultants?market=mining&service=")));

  const manyTools = services.map((row, id) => ({ title: "Drill tool " + id, id }));
  const second = homeSearchIndex("both", [], manyTools, [{ display_name: "Acme", headline: "Drilling" }], []);
  assert.equal(findHomeMatches(second, "drill").at(-1).title, "Acme");
});

test("unmatched text can search either full catalogue without leaking the query into URL parameters", () => {
  const { suggestions, groups } = homeSearchResults([], "  R&D + maps  ", "oil_gas");
  assert.deepEqual(suggestions, []);
  assert.equal(groups[0].href, "/vault/resources?q=R%26D%20%2B%20maps");
  assert.equal(groups[1].href, "/consultants?market=oil-gas&q=R%26D+%2B+maps");
  assert.deepEqual(homeSearchResults([], "  ", "mining").groups, []);
});

test("homepage search finds the jobs board, calendar and reports even before listings arrive", () => {
  const index = homeSearchIndex("oil_gas", [], [], [], [], {});
  for (const [term, href] of [
    ["jobs", "/jobs"], ["events", "/whats-on"], ["courses", "/whats-on"],
    ["reports", "/intelligence"], ["consultants", "/consultants?market=oil-gas"], ["vault", "/vault"],
  ]) {
    const { suggestions, related, groups } = homeSearchResults(index, term, "oil_gas");
    assert.equal(suggestions[0].href, href);
    assert.equal(related[0].href, href);
    assert.ok(groups.every(group => !group.rows.length));
  }
});

test("community matches preserve job and calendar links, leaving both directory and tool matches visible", () => {
  const training = "/whats-on?item=training-7&start=2027-06-02";
  const event = "/whats-on?item=event-9&start=2027-06-05";
  const index = homeSearchIndex("both", [], [{ id: 3, title: "Survey planner" }],
    [{ display_name: "Survey specialists", path: "/consultants/survey" }], [], {
      jobs: [{ id: 2, title: "Survey technician", company: "Delta", location: "Perth" }],
      dates: [
        { type: "Training", title: "Survey basics", detail: "Training · Perth", href: training },
        { type: "Event", title: "Survey Forum", detail: "Event · Adelaide", href: event },
      ],
    });
  const { groups, related, suggestions } = homeSearchResults(index, "survey", "both");
  assert.equal(suggestions.length, 5);
  assert.deepEqual(groups.map(g => g.rows.map(r => r.href)), [["/vault/3"], ["/consultants/survey"]]);
  assert.deepEqual(related.map(r => r.href), ["/jobs/2", training, event]);
  assert.equal(findHomeMatches(index, "Perth jobs")[0].href, "/jobs/2");
  assert.equal(findHomeMatches(index, "Perth training")[0].href, training);
  assert.equal(submitHomeSearch(suggestions, -1, true, "Survey forum").href, event);
});

test("submit uses a visible selection or exact match and falls back to free text after Escape", () => {
  const index = homeSearchIndex("mining", [], [], [], homeProjects("mining"));
  const choices = [...findHomeMatches(index, "drill"), { href: "/vault/resources?q=drill" }];
  assert.equal(submitHomeSearch(choices, -1, true, "drill"), undefined);
  assert.equal(submitHomeSearch(choices, -1, true, "DRILLING").project, "drilling");
  assert.equal(submitHomeSearch(choices, 1, true, "drill"), choices[1]);
  assert.equal(submitHomeSearch(choices, -1, false, "Drill & blast"), undefined);
  assert.equal(submitHomeSearch(choices, 1, false, "drill"), undefined);
});

test("drill and blast still finds both the specific service and Vault tools", () => {
  const categories = [{ name: "Planning", slug: "planning", services: [
    { name: "Drill & Blast Engineering", slug: "mine-planning-drill-blast-engineering" },
  ] }];
  const tools = [{ id: 1, title: "Directional calculator", category: "Drill & Blast", topic: "Drilling" }];
  const index = homeSearchIndex("mining", categories, tools, [], homeProjects("mining"));
  assert.deepEqual(findHomeMatches(index, "DRILL and blast").map(row => row.href), [
    "/consultants?market=mining&service=mine-planning-drill-blast-engineering", "/vault/1",
  ]);
  assert.ok(findHomeMatches(index, "drilling").some(row => row.href === "/vault/1"));
});

test("home search leads to the shared Talent Hub in every industry", () => {
  for (const market of ["mining", "oil_gas", "both"]) {
    const index = homeSearchIndex(market, [], [], [], [], {});
    for (const query of ["talent hub", "candidates", "recruitment"]) {
      const { suggestions, related } = homeSearchResults(index, query, market);
      assert.equal(suggestions[0]?.href, "/talenthub");
      assert.equal(related[0]?.href, "/talenthub");
    }
    const { suggestions } = homeSearchResults(index, "Talent Hub", market);
    assert.equal(submitHomeSearch(suggestions, -1, true, "Talent Hub")?.href, "/talenthub");
  }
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

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const swc = require("next/dist/build/swc");
const { createClient } = require("@supabase/supabase-js");

// Use the installed query builder against an in-memory fetch implementation.
// No credentials, live data or Next.js request context are needed.
function loadDiscovery(fixtures) {
  const requests = [];
  const baseUrl = "https://public.example.test";
  const client = createClient(baseUrl, "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const body = init.body ? JSON.parse(init.body) : null;
        const name = url.pathname.split("/").at(-1);
        requests.push({ name, query: url.searchParams, body });
        const result = fixtures[name];
        const value = typeof result === "function" ? result(body) : result;
        if (!value) return Response.json({ message: "Missing" }, { status: 404 });
        return Response.json(value);
      },
    },
  });
  const mocks = {
    "server-only": {},
    "next/cache": { unstable_cache: (load) => load },
    "@/lib/supabasePublicServer": { supabasePublicServer: () => client },
    "@/lib/supabaseEnv": { getSupabaseUrl: () => baseUrl },
  };
  function load(name) {
    if (mocks[name]) return mocks[name];
    const path = name.slice(2) + (name.endsWith(".mjs") ? "" : ".js");
    const code = swc.transformSync(fs.readFileSync(path, "utf8"), {
      jsc: { parser: { syntax: "ecmascript" }, target: "es2022" },
      module: { type: "commonjs" },
    }).code;
    const exports = {};
    vm.runInNewContext(code, { exports, require: load, URLSearchParams, console });
    return exports;
  }
  return { api: load("@/lib/homeDiscovery"), requests };
}

test("directory associates services by category ID even when market slugs coincide", async () => {
  const { api, requests } = loadDiscovery({
    service_categories: [
      { id: 1, name: "Safety", slug: "safety", market: "mining" },
      { id: 2, name: "Safety", slug: "safety", market: "oil_gas" },
    ],
    services: [{ category_id: 2, name: "Well control", slug: "well-control" }],
  });
  const rows = await api.getHomeDirectory("both");
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ query }) => query.get("market") === "in.(mining,oil_gas)"));
  assert.equal(rows[0].services.length, 0);
  assert.equal(rows[1].services[0].slug, "well-control");
});

test("featured profiles mix both markets without duplicates or private metadata", async () => {
  const { api, requests } = loadDiscovery({
    get_consultants_directory_page: ({ p_market }) => [
      { id: "shared", display_name: "Shared", slug: "shared-team", metadata: { logo: { path: "logo.jpg" } } },
      { id: p_market, display_name: p_market },
    ],
  });
  const rows = await api.getHomeConsultants("both", 10);
  assert.ok(requests.every(({ body }) => body.p_page_size === 3 && body.p_seed_bucket === "home-featured-10"));
  assert.deepEqual(Array.from(rows, (row) => row.path), [
    "/consultants/shared-team", "/consultants/mining", "/consultants/oil_gas",
  ]);
  assert.equal(rows[0].metadata, undefined);
  assert.match(rows[0].logoUrl, /render\/image\/public\/portfolio\/logo.jpg\?width=96/);
});

test("single-market features omit unnamed and clearly mismatched cards, keeping shared disciplines", async () => {
  const { api } = loadDiscovery({
    get_consultants_directory_page: [
      { id: 1, display_name: null },
      { id: 2, display_name: "Geo", headline: "Mineral-processing consultants" },
      { id: 3, display_name: "Petroleum Services" },
      { id: 4, display_name: "Project planning" },
      { id: 5, display_name: "Rare", headline: "Mining and natural gas" },
    ],
  });
  assert.deepEqual(Array.from(await api.getHomeConsultants("mining", 1), (row) => row.id), [2, 4, 5]);
  assert.deepEqual(Array.from(await api.getHomeConsultants("oil_gas", 1), (row) => row.id), [3, 4, 5]);
});

test("the hero links to the earliest relevant calendar item and handles quiet weeks", () => {
  const { api } = loadDiscovery({});
  const events = [
    { title: "Mining Technology Forum" },
    { title: "LNG and offshore engineering" },
    { title: "Resources Careers Day" },
  ];
  assert.equal(api.featuredHomeDate(events, "both"), events[0]);
  assert.equal(api.featuredHomeDate(events, "mining"), events[0]);
  assert.equal(api.featuredHomeDate(events, "oil_gas"), events[1]);
  assert.equal(api.featuredHomeDate(events.slice(1), "mining"), events[2]);
  assert.equal(api.featuredHomeDate(events.slice(0, 1), "oil_gas"), undefined);
  assert.equal(api.featuredHomeDate([], "both"), undefined);
});

test("project consultants require public approval and count once per category", async () => {
  const { api, requests } = loadDiscovery({ consultants: [
    { display_name: "Acme", slug: "acme", metadata: { private: true },
      consultant_services: [1, 1, 2, null].map(category_id => ({ services: { category_id } })) },
    { display_name: " " },
  ] });
  const rows = await api.getProjectPeople();
  assert.equal(requests.length, 1);
  const { query } = requests[0];
  assert.equal(query.get("status"), "eq.approved");
  assert.equal(query.get("visibility"), "eq.public");
  assert.equal(query.get("profile_type"), "in.(consultant,both)");
  assert.equal(rows.length, 1);
  assert.deepEqual(Array.from(rows[0].categories), [1, 2]);
  assert.equal(rows[0].metadata, undefined);
  assert.equal(rows[0].consultant_services, undefined);
});

test("only selected weekly tools sign one thumbnail each, and missing previews keep their card", async () => {
  const { api, requests } = loadDiscovery({
    resources: Array.from({ length: 6 }, (_, id) => ({
      id, slug: String(id), title: "Mine design",
      resource_images: [{ object_path: String(id), bucket_name: "resources" }],
    })),
    3: { signedURL: "/preview-3" },
    5: { signedURL: "/preview-5" },
  });
  const cards = await api.getHomeTools("mining", 1);
  assert.deepEqual(Array.from(cards, (row) => row.id), [3, 4, 5]);
  assert.match(cards[0].previewUrl, /preview-3$/);
  assert.equal(cards[1].previewUrl, null);
  assert.equal(requests[0].query.get("status"), "eq.approved");
  assert.equal(requests[0].query.get("resource_images.limit"), "1");
  assert.equal(requests[0].query.get("limit"), "500");
  assert.equal(requests.length, 4);
  assert.ok(requests.slice(1).every(({ body }) => body.transform.width === 640));
});

test("oil and gas requires positive relevance, with no mining or generic fallback", async () => {
  const resources = [
    { slug: "mine", title: "Mine planning and gas monitoring" },
    { slug: "unknown", title: "Project planning" },
    { slug: "nextmaps", title: "Maps" },
    { slug: "energy", title: "Petroleum reserves calculator" },
  ];
  const { api } = loadDiscovery({ resources });
  const rows = await api.getHomeTools("oil_gas", 0);
  assert.deepEqual(Array.from(rows, (row) => row.slug), ["nextmaps", "energy"]);
  assert.equal(rows[0].category, "Mapping");
  resources.splice(2);
  assert.equal((await api.getHomeTools("oil_gas", 1)).length, 0);
});

test("the picker uses active Vault categories and shares a single approved pool with search and features", async () => {
  const { api, requests } = loadDiscovery({
    resource_categories: [{ id: 1, name: "HSE" }],
    resources: [{ slug: "mine", title: "Mine safety" },
      { slug: "nextmaps", category_id: 1, resource_categories: { name: "HSE", slug: "hse" } }],
  });
  const categories = await api.getVaultCategories();
  const pool = api.getHomeToolPool("both");
  const rows = await api.getHomeToolPool("oil_gas", pool);
  const cards = await api.getHomeTools("both", 0, pool);
  assert.equal(requests[0].query.get("is_active"), "eq.true");
  assert.equal(requests[1].query.get("status"), "eq.approved");
  assert.equal(cards.length, 2);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].category, "HSE");
  assert.equal(rows[0].categorySlug, "hse");
  assert.equal(rows[0].categoryId, categories[0].id);
  assert.equal(requests.length, 2);
});

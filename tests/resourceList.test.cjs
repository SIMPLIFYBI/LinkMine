const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const swc = require("next/dist/build/swc");

function loadModule(file, dependencies = {}) {
  const code = swc.transformSync(fs.readFileSync(file, "utf8"), {
    jsc: { parser: { syntax: "ecmascript" }, target: "es2022" },
    module: { type: "commonjs" },
  }).code;
  const exports = {};
  vm.runInNewContext(code, { exports, URL, process: { env: {} }, require(name) {
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    throw new Error(`Unexpected dependency: ${name}`);
  } });
  return exports;
}

const resourceHub = loadModule("lib/resourceHubServer.js", {
  "@/lib/resourceHub": loadModule("lib/resourceHub.js"),
});

async function list(params, { user = null, admin = false, hero = null } = {}) {
  const queries = [];
  const signed = [];
  const rows = {
    resources: [{ id: "first", owner_user_id: "creator", consultant_id: "profile" }, { id: "second" }],
    resource_homepage_placements: { hero_resource_id: hero },
    resource_images: [{ id: "image", resource_id: "first", object_path: "preview.png" }],
    app_admins: admin ? { user_id: user } : null,
    consultants: [{ id: "profile", user_id: "creator", logo_url: "https://example.com/logo.png" }],
  };
  const client = {
    auth: { getUser: async () => ({ data: { user: user && { id: user } } }) },
    from(table) {
      const filters = {};
      return {
        select(fields) { this.fields = fields; return this; },
        eq(key, value) { filters[key] = value; return this; },
        order() { return this; },
        range() { return this; },
        limit() { return this; },
        in() { return this; },
        or() { return this; },
        maybeSingle() { this.single = true; return this; },
        then(resolve) {
          queries.push({ table, filters, fields: this.fields, single: this.single });
          const data = table === "resources" && filters.id ? { id: filters.id } : rows[table];
          resolve({ data: this.single && Array.isArray(data) ? data[0] : data });
        },
      };
    },
    storage: { from: () => ({
      async createSignedUrl(path) {
        signed.push(path);
        return { data: { signedUrl: "signed-preview" } };
      },
    }) },
  };
  const route = loadModule("app/api/resources/route.js", {
    "next/server": { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    "@/lib/apiTiming": { timedRoute: (_, handler) => handler() },
    "@/lib/supabaseServerClient": { supabaseServerClient: () => client },
    "@/lib/supabaseAdminClient": { supabaseAdminClient: () => client },
    "@/lib/emails/sendNewResource": {},
    "@/lib/resourceHubServer": resourceHub,
    "@/lib/vaultCategoryAssignments.mjs": loadModule("lib/vaultCategoryAssignments.mjs"),
  });
  const response = await route.GET({ url: `https://example.com/api/resources?${params}` });
  return { ...response, signed, queries, resources: queries.filter(q => q.table === "resources") };
}

test("Discover keeps searchable tags and appends an approved off-page hero without signing previews", async () => {
  const { body, queries, signed, resources } = await list("view=discover&limit=1", { hero: "banner" });
  assert.match(resources[0].fields, /resource_tag_links/);
  assert.deepEqual(resources[1].filters, { id: "banner", status: "approved" });
  assert.deepEqual(Array.from(body.resources, row => row.id), ["first", "banner"]);
  assert.equal(body.paging.hasMore, true);
  assert.equal(queries.some(q => q.table === "resource_images"), false);
  assert.deepEqual(signed, []);
});

test("the index skips placement, previews and ownership checks even for signed-in users", async () => {
  const { body, queries, signed } = await list("view=index&limit=1", { user: "reader", hero: "banner" });
  assert.deepEqual(Array.from(body.resources, row => row.id), ["first"]);
  assert.equal(body.resources[0].consultantIconUrl, "https://example.com/logo.png");
  assert.equal(queries.some(q => ["resource_images", "resource_homepage_placements"].includes(q.table)), false);
  assert.equal(queries.some(q => q.table === "consultants" && q.single), false);
  assert.deepEqual(signed, []);
});

test("existing default and card views still return signed preview URLs", async () => {
  for (const params of ["", "view=card"]) {
    const { body, signed } = await list(params);
    assert.deepEqual(signed, ["preview.png"]);
    assert.equal(body.resources[0].resourceImages[0].url, "signed-preview");
  }
});

test("only admins can filter public lists by non-approved status", async () => {
  const params = "view=index&status=draft";
  const guest = await list(params);
  const admin = await list(params, { user: "moderator", admin: true });
  assert.equal(guest.resources[0].filters.status, "approved");
  assert.equal(admin.resources[0].filters.status, "draft");
  assert.equal(admin.body.isAdmin, true);
});

test("mine requires authentication before querying resources and applies the owner filter", async () => {
  const params = "view=discover&mine=1&status=draft";
  const guest = await list(params);
  assert.equal(guest.status, 401);
  assert.equal(guest.resources.length, 0);
  const owner = await list(params, { user: "creator" });
  assert.deepEqual(owner.resources[0].filters, { owner_user_id: "creator", status: "draft" });
});

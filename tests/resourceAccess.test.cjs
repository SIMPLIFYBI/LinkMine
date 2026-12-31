const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const swc = require("next/dist/build/swc");

const code = swc.transformSync(fs.readFileSync("app/api/resources/[id]/access/route.js", "utf8"), {
  jsc: { parser: { syntax: "ecmascript" }, target: "es2022" },
  module: { type: "commonjs" },
}).code;
const external = { resource_type: "external", status: "approved", source_url: "https://example.com/" };
const hosted = { resource_type: "hosted", status: "approved", owner_user_id: "publisher" };

function openResource({ resource = hosted, userId = "reader", events = [], logError = null } = {}) {
  const calls = [];
  const order = [];
  const rows = {
    resources: resource,
    resource_user_quotas: { max_downloads_per_day: 2, max_download_bytes_per_day: 100 },
    resource_download_events: events,
    resource_assets: { id: "file", object_path: "path", size_bytes: 40 },
  };
  const client = {
    from(table) {
      return {
        select() { return this; },
        eq() { return this; },
        order(key, options) { order.push([key, options.ascending]); return this; },
        limit(count) { assert.equal(count, 1); return this; },
        gte() { return this.maybeSingle(); },
        async maybeSingle() {
          calls.push(table);
          return { data: rows[table] };
        },
        async insert(row) {
          calls.push("download");
          assert.equal(row.bytes_served, 40);
          return { error: logError };
        },
      };
    },
    async rpc(name, args) {
      calls.push(name);
      if (name === "record_resource_open") {
        assert.equal(args.p_access_kind, resource.resource_type);
        assert.equal(args.p_source_surface, "resource_detail");
      }
      return {};
    },
    storage: { from: () => ({
      async createSignedUrl(path, seconds) {
        calls.push("sign");
        assert.equal(path, "path");
        assert.equal(seconds, 60);
        return { data: { signedUrl: "signed" } };
      },
    }) },
  };
  const exports = {};
  vm.runInNewContext(code, { exports, require(name) {
    if (name === "next/server") return { NextResponse: { json: (body, options) => ({ body, ...options }) } };
    if (name === "@/lib/supabaseServerClient") return { supabaseServerClient: () => client };
    if (name === "@/lib/resourceHubServer") return { getResourceAuthContext: async () => ({ userId, isAdmin: false }) };
    throw new Error(`Unexpected dependency: ${name}`);
  } });
  const req = { json: async () => ({ sourceSurface: " Resource_Detail " }) };
  return { calls, order, response: exports.POST(req, { params: { id: "resource" } }) };
}

test("external links record signed-in opens and skip the authenticated RPC for guests", async () => {
  const guest = openResource({ resource: external, userId: null });
  assert.equal((await guest.response).body.sourceUrl, external.source_url);
  assert.deepEqual(guest.calls, ["resources"]);
  const signedIn = openResource({ resource: external });
  assert.equal((await signedIn.response).body.sourceUrl, external.source_url);
  assert.deepEqual(signedIn.calls, ["resources", "record_resource_open"]);
});

test("no hosted asset or quota work starts before access is granted", async () => {
  const guest = openResource({ userId: null });
  assert.equal((await guest.response).status, 401);
  assert.deepEqual(guest.calls, ["resources"]);
  const draft = openResource({ resource: { ...hosted, status: "draft" } });
  assert.equal((await draft.response).status, 403);
  assert.deepEqual(draft.calls, ["resources"]);
});

test("hosted access prefers the current asset then the newest version, and records both events", async () => {
  const { response, order, calls } = openResource({ events: [{ bytes_served: 60 }] });
  assert.equal((await response).body.signedUrl, "signed");
  assert.deepEqual(order, [["is_current", false], ["version_no", false], ["created_at", false]]);
  assert.deepEqual(calls.slice(-3), ["sign", "download", "record_resource_open"]);
});

test("count and bandwidth limits both prevent signing or logging", async () => {
  for (const sizes of [[10, 10], [61]]) {
    const { response, calls } = openResource({ events: sizes.map((bytes_served) => ({ bytes_served })) });
    assert.equal((await response).status, 429);
    assert.equal(calls.some((name) => ["sign", "download", "record_resource_open"].includes(name)), false);
  }
});

test("a failed download log withholds the signed URL and open event", async () => {
  const { response, calls } = openResource({ logError: { message: "failed" } });
  const result = await response;
  assert.equal(result.status, 400);
  assert.equal(result.body.signedUrl, undefined);
  assert.equal(calls.includes("record_resource_open"), false);
});

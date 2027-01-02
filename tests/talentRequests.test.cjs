const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const swc = require("next/dist/build/swc");

function loadModule(path, dependencies) {
  const code = swc.transformSync(fs.readFileSync(path, "utf8"), {
    jsc: { parser: { syntax: "ecmascript" }, target: "es2022" },
    module: { type: "commonjs" },
  }).code;
  const exports = {};
  vm.runInNewContext(code, { exports, URL, require(name) {
    if (name in dependencies) return dependencies[name];
    throw new Error("Unexpected dependency " + name);
  } });
  return exports;
}

async function requestProfile(id, { marked = false, markerError = null, unknown = false } = {}) {
  let writes = 0;
  let notifications = 0;
  const user = { id: "requester" };
  const sb = {
    auth: { getUser: async () => ({ data: { user } }) },
    from: (table) => ({
      select() { return this; },
      eq() { return this; },
      maybeSingle: async () => ({ data: table === "talent_requester_profiles" ? { user_id: user.id } : { worker_id: id } }),
      insert() { writes++; return this; },
      single: async () => ({ data: { id: "request", status: "pending" } }),
    }),
  };
  const admin = {
    from: () => ({
      select() { return this; },
      in() { return this; },
      eq(column) {
        if (column === "is_test_profile") return { data: marked ? [{ worker_id: id }] : [], error: markerError };
        return this;
      },
      // Public ID lookup and the alias lookup for the email both go through the service role.
      maybeSingle: async () => ({ data: unknown ? null : { worker_id: id, talent_alias: "Test alias" } }),
    }),
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "candidate@example.test" } } }) } },
  };
  const dependencies = {
    "server-only": {},
    "next/server": { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    "@/lib/supabaseServerClient": { supabaseServerClient: async () => sb },
    "@/lib/supabaseAdminClient": { supabaseAdminClient: () => admin },
    "@/lib/supabaseEnv": { getSupabaseServiceRoleKey: () => "configured" },
    "@/lib/talentSamples.mjs": await import("../lib/talentSamples.mjs"),
    "@/lib/talentConnectionMessage": loadModule("lib/talentConnectionMessage.js", {}),
    "@/lib/emailPostmark": { sendEmail: async () => { notifications++; } },
    "@/lib/emails/talentConnectionRequest": { buildTalentConnectionRequestEmail: () => ({}) },
    "@/lib/siteUrl": { siteUrl: (path) => path },
  };
  dependencies["@/lib/talentExamplesServer"] = loadModule("lib/talentExamplesServer.js", dependencies);
  const { POST } = loadModule("app/api/talent/requests/route.js", dependencies);
  const result = await POST({ json: async () => ({ candidatePublicId: "public-" + id, message: "Would you consider a contract?" }) });
  return { status: result.status, writes, notifications };
}

test("original and admin-marked examples never trigger a request or email", async () => {
  const expected = { status: 400, writes: 0, notifications: 0 };
  assert.deepEqual(await requestProfile("10000000-0000-4000-8000-000000000003"), expected);
  assert.deepEqual(await requestProfile("extra-example", { marked: true }), expected);
});

test("a failed marker lookup cannot cause a request to be sent", async () => {
  const result = await requestProfile("unknown", { markerError: new Error("offline") });
  assert.deepEqual(result, { status: 503, writes: 0, notifications: 0 });
});

test("a public member can still receive a request and notification", async () => {
  assert.deepEqual(await requestProfile("member"), { status: 201, writes: 1, notifications: 1 });
});

test("an unknown or private public ID is rejected without a write", async () => {
  assert.deepEqual(await requestProfile("member", { unknown: true }), { status: 404, writes: 0, notifications: 0 });
});

import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { queryHomeDates, queryHomeJobs, upcomingDates } from "../lib/homeOpportunities.mjs";

const now = new Date("2027-01-31T14:00:00Z");

// Capture the exact PostgREST request in memory without a database or credentials.
async function requestFor(build) {
  let request;
  const sb = createClient("https://example.invalid", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url) => {
      request = new URL(url);
      return Response.json([]);
    } },
  });
  await build(sb);
  return request.searchParams;
}

test("home jobs restrict exposure to open, unexpired public listings by category market", async () => {
  for (const market of ["mining", "oil_gas", "both"]) {
    const query = await requestFor((sb) => queryHomeJobs(sb, market, now));
    assert.equal(query.get("status"), "eq.open");
    assert.equal(query.get("listing_type"), "in.(Public,Both)");
    assert.equal(query.get("close_date"), "gte.2027-01-31");
    assert.equal(query.get("category.market"), market === "both" ? null : `eq.${market}`);
    assert.equal(query.get("select").includes("service_categories!inner"), market !== "both");
    assert.doesNotMatch(query.get("select"), /contact|recipient|created_by|\*/);
  }
});

test("calendar reads require published events or scheduled sessions of published courses", async () => {
  const events = await requestFor((sb) => queryHomeDates(sb, "events", now));
  const training = await requestFor((sb) => queryHomeDates(sb, "training", now));
  assert.equal(events.get("status"), "eq.published");
  assert.equal(training.get("status"), "eq.scheduled");
  assert.equal(training.get("training_courses.status"), "eq.published");
  assert.match(training.get("select"), /training_courses!inner/);
  for (const query of [events, training]) {
    assert.equal(query.get("starts_at"), `gte.${now.toISOString()}`);
    assert.doesNotMatch(query.get("select"), /join_url|booking|created_by|\*/);
  }
});

test("dates skip stale and repeat sessions, sort across offsets and preserve the selected session", () => {
  const course = { id: "course", title: "Pit design" };
  const session = { id: "early", training_courses: course, starts_at: "2027-02-01T00:15:00+08:00", delivery_method: "online" };
  const event = { id: "talk", title: "Mine planning", starts_at: "2027-01-31T18:00:00Z", state: "WA" };
  const items = upcomingDates([event], [
    { ...session, id: "later", starts_at: "2027-02-02T09:00:00Z" },
    { ...session, id: "ended", starts_at: "2027-01-31T10:00:00Z" },
    session,
  ], now);
  assert.deepEqual(items.map(({ title }) => title), ["Pit design", "Mine planning"]);
  assert.deepEqual(items.map(({ type }) => type), ["Training", "Event"]);
  const params = new URL(items[0].href, "https://example.invalid").searchParams;
  assert.equal(params.get("item"), "training-early");
  assert.equal(params.get("start"), session.starts_at);
  assert.match(items[1].href, /item=event-talk/);
});

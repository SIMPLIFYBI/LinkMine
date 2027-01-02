import assert from "node:assert/strict";
import test from "node:test";
import { formatAvailability, formatExperienceLength, monthsBetween, updateDirectory } from "../lib/talentDirectory.mjs";

test("role length is rounded down to whole years, with no dates", () => {
  assert.equal(formatExperienceLength(0, false), "Under 1 yr");
  assert.equal(formatExperienceLength(11, false), "Under 1 yr");
  assert.equal(formatExperienceLength(12, false), "1 yr");
  assert.equal(formatExperienceLength(47, false), "3 yrs");
  assert.equal(formatExperienceLength(25, true), "Current · 2 yrs");
  assert.equal(formatExperienceLength(null, true), "Current role");
  assert.equal(formatExperienceLength(null, false), null);
});

test("months between dates matches Postgres age()", () => {
  // age('2022-05-09', '2020-03-17') = 2 years 1 month 22 days = 25 months.
  assert.equal(monthsBetween("2020-03-17", "2022-05-09"), 25);
  assert.equal(monthsBetween("2020-03-01", "2020-03-31"), 0);
  assert.equal(monthsBetween("2020-03-31", "2020-04-30"), 0);
  assert.equal(monthsBetween("2020-01-15", "2021-01-15"), 12);
  assert.equal(monthsBetween("2022-01-01", "2020-01-01"), 0);
  assert.equal(monthsBetween("", "2020-01-01"), null);
});

test("availability shows the month, never the day", () => {
  assert.deepEqual(formatAvailability(true, "2027-02-14"), { tone: "now", label: "Available now" });
  const later = formatAvailability(false, "2027-02-01");
  assert.equal(later.tone, "later");
  assert.match(later.label, /^Available from Feb 2027$/);
  assert.equal(formatAvailability(false, ""), null);
});

test("saving a profile replaces its directory entry by public ID", () => {
  const other = { id: "public-b", isExample: false, experiences: [] };
  const mine = { id: "public-a", headline: "Old", isExample: false, experiences: [] };
  const profile = { id: "worker-a", publicId: "public-a", visibility: "public", status: "approved" };
  const preview = { ...mine, headline: "New" };
  assert.deepEqual(updateDirectory([mine, other], profile, preview), [preview, other]);
  assert.deepEqual(updateDirectory([mine, other], { ...profile, visibility: "private" }, preview), [other]);
  // A brand new profile without a public ID yet is not added until the save returns one.
  assert.deepEqual(updateDirectory([other], { ...profile, publicId: null }, { ...preview, id: null }), [other]);
});

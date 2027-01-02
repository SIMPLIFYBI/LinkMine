import assert from "node:assert/strict";
import test from "node:test";
import { filterTalent, orderTalent, updateDirectory } from "../lib/talentDirectory.mjs";
import { onboardingPath, signupCallbackPath, PROFILE_PATH, TALENT_SIGNUP } from "../lib/talentLinks.mjs";
import { isOriginalExample } from "../lib/talentSamples.mjs";

const planner = {
  id: "1", displayName: "Amber Jaguar", location: "Perth, WA", headline: "Open pit planning",
  bioPreview: "Mine scheduling", roles: [], experiences: [{ roleTitle: "Drill & Blast Engineer", company: "Rock Co", description: "Pilbara" }],
  isExample: true,
};
const analyst = {
  id: "2", displayName: "Opal Eagle", location: "Brisbane, QLD", headline: "Analyst",
  roles: [{ name: "Process data" }], experiences: [], isExample: false,
};

test("matches wording across experience, services and profile fields without requiring a service", () => {
  const profiles = [planner, analyst];
  for (const query of ["DRILL and blast", "drill-blast jaguar", "Scheduling pErth", "rock pilbara", " Open PIT  "]) {
    assert.deepEqual(filterTalent(profiles, query, ""), [planner]);
  }
  assert.deepEqual(filterTalent(profiles, "process data", ""), [analyst]);
  assert.deepEqual(filterTalent(profiles, "analyst", "Perth, WA"), []);
  assert.deepEqual(filterTalent(profiles, "", "Brisbane, QLD"), [analyst]);
  assert.deepEqual(filterTalent(profiles, " ", ""), profiles);
});

test("members stay first and query order is preserved within each group", () => {
  const sparse = { ...planner, id: "3", experiences: [] };
  const newer = { ...analyst, id: "4" };
  const rows = [sparse, newer, planner, analyst];
  assert.deepEqual(orderTalent(rows), [newer, analyst, planner, sparse]);
  assert.equal(rows[0], sparse);
});

test("private and unapproved saves remove the public copy and never add a preview", () => {
  const rows = [analyst, planner];
  const profile = { id: analyst.id, visibility: "public", status: "approved" };
  const draft = { ...analyst, headline: "New headline" };
  assert.deepEqual(updateDirectory(rows, { ...profile, visibility: "private" }, draft), [planner]);
  assert.deepEqual(updateDirectory(rows, { ...profile, status: "draft" }, draft), [planner]);
  assert.deepEqual(updateDirectory(rows, profile, draft), [draft, planner]);
  assert.deepEqual(updateDirectory([planner], profile, draft), [draft, planner]);
});

test("only known original examples are recognised, including both seed batches", () => {
  assert.equal(isOriginalExample("dfe09c51-0808-4f26-8826-b4046eaf7892"), true);
  assert.equal(isOriginalExample("10000000-0000-4000-8000-000000000001"), true);
  assert.equal(isOriginalExample("8D1D53A9-C07A-4B26-BBB2-100000000015"), true);
  assert.equal(isOriginalExample("10000000-0000-4000-8000-000000000016"), false);
  assert.equal(isOriginalExample("8d1d53a9-c07a-4b26-bbb2-100000000000"), false);
  assert.equal(isOriginalExample("Amber Jaguar"), false);
  assert.equal(isOriginalExample(null), false);
});

test("only an explicit Talent Hub profile signup continues into the editor", () => {
  const signup = new URL(TALENT_SIGNUP, "https://youmine.io");
  const destination = signup.searchParams.get("redirect");
  assert.equal(destination, PROFILE_PATH);
  assert.equal(onboardingPath(destination), "/onboarding?source=talenthub");
  const oauth = new URL(signupCallbackPath(destination), signup.origin);
  assert.equal(oauth.searchParams.get("redirect"), PROFILE_PATH);
  assert.equal(oauth.hash, "");
  for (const path of [null, "/account", "/talenthub", "//other.test/talenthub#my-profile"]) {
    assert.equal(onboardingPath(path), "/onboarding");
    assert.equal(signupCallbackPath(path), "/auth/callback");
  }
});

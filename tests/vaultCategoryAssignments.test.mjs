import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  assignments, filterVaultCategory, publicVaultRow, suggestedCategory, updateReviewedCategory,
} from "../lib/vaultCategoryAssignments.mjs";

const reviewed = ({ id, slug, updatedAt }) =>
  ({ id, slug, status: "approved", updated_at: updatedAt, category_id: null, resource_categories: null });

test("the one-time SQL migration matches the exact assignments shown to the admin", () => {
  const sql = readFileSync(new URL("../db/migrations/20270101_01_assign_vault_categories.sql", import.meta.url), "utf8");
  const values = Array.from(sql.matchAll(/^\s*\('(.+)'\),?$/gm), match => match[1].split("', '"));
  assert.deepEqual(values, assignments.map(entry =>
    [entry.id, entry.slug, entry.updatedAt, entry.category.id, entry.category.slug]));
  assert.match(sql, /resource\.category_id is null/);
  assert.match(sql, /resource\.status = 'approved'/);
  assert.match(sql, /resource\.updated_at = reviewed\.reviewed_at::timestamptz/);
});

function setup() {
  const requests = [];
  const sb = createClient("https://example.invalid", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, init) => {
      const body = init.body ? JSON.parse(init.body) : null;
      requests.push({ query: new URL(url).searchParams, method: init.method, body });
      return Response.json(body ? { id: assignments[0].id, ...body, updated_at: "2027-01-01T03:12:34Z" } : []);
    } },
  });
  return { sb, requests };
}

test("only the 14 reviewed unassigned resources get public fallback categories", () => {
  assert.equal(new Set(assignments.map(entry => entry.id)).size, 14);
  for (const entry of assignments) {
    const original = reviewed(entry);
    const row = publicVaultRow(original);
    assert.equal(row.category_id, entry.category.id);
    assert.equal(row.resource_categories.name, entry.category.name);
    assert.equal(original.category_id, null);
    assert.equal(suggestedCategory(row), null);
    for (const change of [
      { id: "another" }, { slug: "different" }, { updated_at: "later" }, { status: "draft" },
      { category_id: "manual" }, { resource_categories: { name: "Manual" } },
    ]) {
      const edited = { ...original, ...change };
      assert.equal(publicVaultRow(edited), edited);
    }
  }
});

test("category pagination includes precisely the matching reviewed revisions alongside stored choices", async () => {
  const { sb, requests } = setup();
  const categoryId = assignments[0].category.id;
  await filterVaultCategory(sb.from("resources").select("id"), categoryId);
  const expression = requests[0].query.get("or");
  assert.ok(expression.includes("category_id.eq." + categoryId));
  for (const entry of assignments) {
    assert.equal(expression.includes("id.eq." + entry.id), entry.category.id === categoryId);
    if (entry.category.id === categoryId) {
      assert.ok(expression.includes("slug.eq." + entry.slug + ",updated_at.eq." + entry.updatedAt));
    }
  }
  assert.match(expression, /status.eq.approved,category_id.is.null/);
  await filterVaultCategory(sb.from("resources").select("id"), "other");
  assert.equal(requests[1].query.get("or"), null);
  assert.equal(requests[1].query.get("category_id"), "eq.other");
});

test("save and undo change only category_id and guard against concurrent changes in the database", async () => {
  const { sb, requests } = setup();
  const entry = assignments[0];
  const row = reviewed(entry);
  for (const change of [{ status: "draft" }, { updated_at: "later" }, { slug: "different" }, { category_id: "manual" }]) {
    assert.equal(await updateReviewedCategory(sb, { ...row, ...change }, false), null);
  }
  assert.equal(await updateReviewedCategory(sb, row, true), null);
  assert.equal(requests.length, 0);
  const saved = await updateReviewedCategory(sb, row, false);
  assert.equal(saved.category_id, entry.category.id);
  const undone = await updateReviewedCategory(sb, { ...row, ...saved }, true);
  assert.equal(undone.category_id, null);
  assert.equal(requests.length, 2);
  for (const [index, { query, body, method }] of requests.entries()) {
    assert.equal(method, "PATCH");
    assert.deepEqual(body, { category_id: index ? null : entry.category.id });
    assert.equal(query.get("id"), "eq." + row.id);
    assert.equal(query.get("slug"), "eq." + row.slug);
    assert.equal(query.get("status"), "eq.approved");
    assert.equal(query.get("updated_at"), "eq." + (index ? saved.updated_at : row.updated_at));
    assert.equal(query.get("category_id"), index ? "eq." + entry.category.id : "is.null");
  }
});

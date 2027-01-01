// Review of the 14 uncategorised, approved public listings on 1 January 2027.
// Scope the labels and backfill to the exact revisions reviewed. A later edit,
// an explicit category or an undo must always take precedence.
const categories = {
  hse: { id: "b264dbe8-1204-4291-966d-28d550d2c32a", name: "HSE" },
  mine_planning: { id: "8cf38c19-cc41-49fd-b8d2-d0ef945bff46", name: "Mine Planning" },
  geology: { id: "8ee55823-7918-48c4-b486-fb9686c3d725", name: "Geology" },
  drill_blast: { id: "5f081043-91bb-4aee-98b3-683d27b769d1", name: "Drill & Blast" },
  training: { id: "84cdafe0-9912-43bd-8cb5-b2e09463e7d6", name: "Training" },
  apps: { id: "67a22c61-8b98-43c4-bde3-69b8de35eecc", name: "Apps" },
  dashboards: { id: "b8ae2eaa-d333-44a1-b247-e624ec027afe", name: "Dashboards" },
};

export const assignments = [
  ["6b941ccc-36ca-4471-8918-8278446ad1ca", "connected-mine-real-time-operations-dashboard", "2026-12-15T01:28:19.978049+00:00", "dashboards"],
  ["62b886b1-d66d-41a1-be34-3311a639856d", "coretrack-digital-core-tracking-platform", "2026-12-15T01:28:19.1596+00:00", "geology"],
  ["e792d0db-8497-4265-8f5c-21b721b14e25", "eigenform-recursive-ai-discovery-platform", "2026-12-15T01:28:19.1596+00:00", "apps"],
  ["82c6fbdd-f40a-49ec-b099-d4c30fb322c8", "fastgeo-ai-geological-logging-platform", "2026-12-15T01:28:19.978049+00:00", "geology"],
  ["fde24ab8-1976-4a8e-859a-f6af0c87d2bb", "fms-live-open-pit-fleet-management-platform", "2026-12-15T01:28:19.1596+00:00", "dashboards"],
  ["ad94c836-986c-4bca-b148-203bcb496908", "ge-sigma-integrated-geosciences-services", "2026-12-15T01:28:19.978049+00:00", "geology"],
  ["599921f3-168a-41dc-820e-c792e5814202", "geologize-practical-geocommunication-training-bundle", "2026-12-15T01:28:19.1596+00:00", "training"],
  ["e49bdeba-22f4-4028-bcda-2443626d60ae", "minemage-short-interval-control-platform", "2026-12-15T01:28:19.1596+00:00", "dashboards"],
  ["351e265d-c940-4ad8-8d99-37e9872c13b2", "mithril-delvepath-directional-survey-calculator", "2026-12-15T01:28:19.1596+00:00", "drill_blast"],
  ["ada4eae1-b667-496b-a6dc-66b34d8ffb81", "radixplore-ai-mineral-exploration-intelligence", "2026-12-15T01:28:19.1596+00:00", "geology"],
  ["d0533ef1-d05b-40c4-b480-8e391d13f60a", "rock-it-field-operations-data-platform", "2026-12-15T01:28:19.1596+00:00", "drill_blast"],
  ["3c333d9d-d604-449b-917c-eb5ddf95aa4c", "smartmine-x-intelligent-mining-operating-system", "2026-12-15T01:28:19.1596+00:00", "apps"],
  ["17b2fe17-cbd7-40c8-83ba-5bce2e987d4f", "smp-365-safety-management-platform", "2026-12-15T01:28:19.1596+00:00", "hse"],
  ["89d9946e-a555-48a4-acac-7a5698c7d6e0", "workmine-connected-mine-operations-platform", "2026-12-15T01:28:19.1596+00:00", "mine_planning"],
].map(([id, slug, updatedAt, category]) => ({
  id, slug, updatedAt, category: { slug: category, ...categories[category] },
}));

const byId = new Map(assignments.map(item => [item.id, item]));

export function suggestedCategory(row) {
  if (row.category_id || row.resource_categories || row.status !== "approved") return null;
  const entry = byId.get(row.id);
  return entry && row.slug === entry.slug && row.updated_at === entry.updatedAt ? entry.category : null;
}

export function publicVaultRow(row) {
  const category = suggestedCategory(row);
  return category ? { ...row, category_id: category.id, resource_categories: category } : row;
}

// Called only by the local review screen, using the admin's regular session
// and existing row-level policies. Every write rechecks the revision.
export async function updateReviewedCategory(sb, row, undo) {
  const entry = byId.get(row.id);
  if (!entry || row.slug !== entry.slug || row.status !== "approved") return null;
  if (undo ? row.category_id !== entry.category.id : !suggestedCategory(row)) return null;
  const query = sb.from("resources").update({ category_id: undo ? null : entry.category.id })
    .eq("id", entry.id).eq("slug", entry.slug).eq("status", "approved").eq("updated_at", row.updated_at);
  const guarded = undo ? query.eq("category_id", entry.category.id) : query.is("category_id", null);
  const { data, error } = await guarded.select("id,category_id,updated_at").maybeSingle();
  if (error) throw error;
  return data;
}

// Keep Vault filters and pagination consistent with display labels while the
// assignments are pending. Only reviewed constants enter the PostgREST expression.
export function filterVaultCategory(query, categoryId) {
  const items = assignments.filter(item => item.category.id === categoryId);
  if (!items.length) return query.eq("category_id", categoryId);
  const rules = items.map(item =>
    `and(id.eq.${item.id},slug.eq.${item.slug},updated_at.eq.${item.updatedAt},status.eq.approved,category_id.is.null)`
  );
  return query.or([`category_id.eq.${items[0].category.id}`, ...rules].join(","));
}

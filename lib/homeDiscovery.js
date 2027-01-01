import "server-only";
import { unstable_cache } from "next/cache";
import { consultantPublicPath } from "@/lib/consultantUrls";
import { pickConsultantLogoUrl, toLogoThumbnailUrl } from "@/lib/consultantLogo";
import { CROSS_MARKET_TOOL_SLUGS, toolTopic } from "@/lib/homeToolTopics.mjs";
import { selectWeeklyItems } from "@/lib/homeWeeklyRotation.mjs";
import { normaliseSiteMarket } from "@/lib/siteMarket";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { publicVaultRow } from "@/lib/vaultCategoryAssignments.mjs";

// Only anonymous reads belong here. Fail outside the cache so a transient error
// doesn't replace a section with an empty result for the full refresh interval.
function cachedList(name, load, revalidate = 300) {
  const cached = unstable_cache(load, ["home-discovery-v2", name], { revalidate });
  return async (...args) => {
    try {
      return await cached(...args);
    } catch (error) {
      console.error(`Home ${name} load failed`, error?.message);
      return [];
    }
  };
}

function marketsFor(market) {
  const value = normaliseSiteMarket(market);
  return value === "both" ? ["mining", "oil_gas"] : [value];
}

export const getHomeDirectory = cachedList("directory", async (market) => {
  const sb = supabasePublicServer();
  const markets = marketsFor(market);
  const [categories, services] = await Promise.all([
    sb.from("service_categories").select("id, name, slug, market").in("market", markets)
      .order("position").order("name"),
    sb.from("services").select("name, slug, category_id").in("market", markets).order("name"),
  ]);
  if (categories.error || services.error) throw categories.error || services.error;

  const byCategory = new Map();
  for (const { category_id, name, slug } of services.data) {
    if (!byCategory.has(category_id)) byCategory.set(category_id, []);
    byCategory.get(category_id).push({ name, slug });
  }
  return categories.data.map(({ id, name, slug, market }) => ({
    id, name, slug, market, services: byCategory.get(id) || [],
  }));
}, 3600);

const loadConsultants = cachedList("consultants", async (market, week, count) => {
  // This directory RPC enforces public visibility, approved status and the
  // consultant profile type, and shuffles the filtered results by seed.
  const { data, error } = await supabasePublicServer().rpc("get_consultants_directory_page", {
    p_market: market,
    p_profile_surface: "consultant",
    p_seed_bucket: `home-featured-${week}`,
    p_page: 1,
    p_page_size: count,
  });
  if (error) throw error;
  return data.filter((row) => row.display_name?.trim()).map(({ id, slug, display_name, headline, location, metadata }) => ({
    id, slug, display_name, headline, location,
    path: consultantPublicPath({ id, slug }),
    logoUrl: toLogoThumbnailUrl(pickConsultantLogoUrl(metadata)),
  }));
});

async function consultantsFor(market, week, count) {
  const lists = await Promise.all(marketsFor(market).map((value) =>
    loadConsultants(value, week, count)
  ));
  const unique = new Map();
  for (let i = 0; i < count; i++) {
    for (const list of lists) {
      const consultant = list[i];
      if (consultant) unique.set(consultant.id, consultant);
    }
  }
  return [...unique.values()].slice(0, count);
}

export async function getHomeConsultants(market, week) {
  if (market === "both") return consultantsFor(market, week, 3);
  // Directory membership can span both sectors. Skip cards whose only explicit
  // reference is to the opposite industry, while keeping shared disciplines.
  const rows = await consultantsFor(market, week, 6);
  return rows.filter(({ display_name, headline }) => {
    const text = [display_name, headline].join(" ");
    const mining = MINING_TEXT.test(text);
    const oil = OIL_GAS_TEXT.test(text);
    return market === "oil_gas" ? !mining || oil : !oil || mining;
  }).slice(0, 3);
}

async function allPages(query) {
  const batch = 500;
  const rows = [];
  for (let start = 0; ; start += batch) {
    const { data, error } = await query().range(start, start + batch - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < batch) return rows;
  }
}

// One public directory read for all categories, with the same status, visibility
// and profile filters as get_consultants_directory_page. Never send the full
// directory to the browser. Only the selected cards leave the server.
export const getProjectPeople = cachedList("project-people", async () => {
  const sb = supabasePublicServer();
  const people = await allPages(() => sb.from("consultants").select(`
    id, slug, display_name, headline, location, logo:metadata->logo,
    logo_url:metadata->>logo_url, camel:metadata->>logoUrl, logo_path:metadata->>logo_path,
    logo_bucket:metadata->>logo_bucket, consultant_services(services(category_id))
  `).eq("status", "approved").eq("visibility", "public").in("profile_type", ["consultant", "both"]).order("id"));
  return people.filter(row => row.display_name?.trim()).map(row => ({
    display_name: row.display_name, headline: row.headline, location: row.location,
    path: consultantPublicPath(row),
    logoUrl: toLogoThumbnailUrl(pickConsultantLogoUrl({ ...row, logoUrl: row.camel })),
    categories: [...new Set(row.consultant_services.map(link => link.services?.category_id).filter(Boolean))],
  }));
});

export const getVaultCategories = cachedList("vault-categories", async () => {
  const { data, error } = await supabasePublicServer().from("resource_categories")
    .select("id,name").eq("is_active", true).order("sort_order").order("name");
  if (error) throw error;
  return data;
}, 3600);

// Vault resources have no market field. Require positive evidence or a
// curated cross-market tool before recommending a listing in Oil & Gas.
const OIL_GAS_TEXT = /\b(oil (?:&|and) gas|natural gas|oilfields?|gasfields?|petroleum|wellbores?|subsea|lng|hydrocarbons?)\b/i;
const MINING_TEXT = /\b(mines?|mining|minerals?|open[ -]pit|blasting|ore|tailings)\b/i;

// Keep all dates searchable. Avoid featuring a clearly unrelated event
// on a single-market homepage when the public calendar covers both sectors.
export function featuredHomeDate(dates, market) {
  if (market === "both") return dates[0];
  const otherIndustry = market === "oil_gas" ? MINING_TEXT : OIL_GAS_TEXT;
  const selectedIndustry = market === "oil_gas" ? OIL_GAS_TEXT : MINING_TEXT;
  return dates.find(({ title }) => selectedIndustry.test(title) || !otherIndustry.test(title));
}

function toolMarkets(row) {
  const text = [row.title, row.summary, row.resource_categories?.name].join(" ");
  const shared = CROSS_MARKET_TOOL_SLUGS.includes(row.slug);
  const oil = OIL_GAS_TEXT.test(text);
  const mining = MINING_TEXT.test(text);
  const markets = [];
  if (shared || !oil || mining) markets.push("mining");
  if (!mining && (shared || oil)) markets.push("oil_gas");
  return markets;
}

const previewUrl = unstable_cache(async (bucket, path) => {
  const { data, error } = await supabasePublicServer().storage.from(bucket).createSignedUrl(path, 86400, {
    transform: { width: 640, height: 360, resize: "cover", quality: 75 },
  });
  if (error) throw error;
  return data?.signedUrl || null;
}, ["home-tool-preview"], { revalidate: 3600 });

// Use the same approved catalogue for rotation, search and Vault counts.
// Only the three featured items below need signed previews.
const loadTools = cachedList("tool-pool", async () => {
  const sb = supabasePublicServer();
  const rows = await allPages(() => sb.from("resources")
    .select("id,slug,title,summary,resource_format,status,updated_at,category_id,resource_categories(name,slug),resource_images(bucket_name,object_path)")
    .eq("status", "approved")
    .order("is_featured", { ascending: false })
    .order("approved_at", { ascending: false, nullsFirst: false })
    .order("id")
    .order("sort_order", { referencedTable: "resource_images" })
    .limit(1, { referencedTable: "resource_images" }));
  return rows.map(publicVaultRow).map(row => ({
    id: row.id, slug: row.slug, title: row.title, summary: row.summary, format: row.resource_format,
    category: row.resource_categories?.name || toolTopic(row.slug),
    categorySlug: row.resource_categories?.slug, categoryId: row.category_id,
    image: row.resource_images?.[0] || null, markets: toolMarkets(row),
  }));
});

export async function getHomeToolPool(market, pool = loadTools()) {
  const value = normaliseSiteMarket(market);
  const rows = await pool;
  return value === "both" ? rows : rows.filter(row => row.markets.includes(value));
}

export async function getHomeTools(market, week, pool = getHomeToolPool(market)) {
  const selected = selectWeeklyItems(await pool, week);
  return Promise.all(selected.map(async ({ image, ...tool }) => ({
    ...tool,
    previewUrl: image?.object_path ? await previewUrl(image.bucket_name, image.object_path).catch(() => null) : null,
  })));
}

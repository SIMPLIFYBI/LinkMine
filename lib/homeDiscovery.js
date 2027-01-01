import "server-only";
import { unstable_cache } from "next/cache";
import { consultantPublicPath } from "@/lib/consultantUrls";
import { pickConsultantLogoUrl, toLogoThumbnailUrl } from "@/lib/consultantLogo";
import { CROSS_MARKET_TOOL_SLUGS, toolTopic } from "@/lib/homeToolTopics.mjs";
import { selectWeeklyItems } from "@/lib/homeWeeklyRotation.mjs";
import { normaliseSiteMarket } from "@/lib/siteMarket";
import { supabasePublicServer } from "@/lib/supabasePublicServer";

// Only anonymous reads belong here. Fail outside the cache so a transient error
// doesn't replace a section with an empty result for the full refresh interval.
function cachedList(name, load, revalidate = 300) {
  const cached = unstable_cache(load, ["home-discovery-v1", name], { revalidate });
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
    name, slug, market, services: byCategory.get(id) || [],
  }));
}, 3600);

const loadConsultants = cachedList("consultants", async (market, week, category, service, count, specialty) => {
  // This directory RPC enforces public visibility, approved status and the
  // consultant profile type, and shuffles the filtered results by seed.
  const { data, error } = await supabasePublicServer().rpc("get_consultants_directory_page", {
    p_market: market,
    p_service_slug: service,
    p_category_slug: category,
    // Some profiles list dozens of services across markets. For a specific project,
    // also require a relevant term in the public company name or headline.
    p_q: specialty,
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

async function consultantsFor(market, week, count, category = null, service = null, specialty = null) {
  const lists = await Promise.all(marketsFor(market).map((value) =>
    loadConsultants(value, week, category, service, count, specialty)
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

export async function getProjectConsultants(market, { category, service, specialty }, week) {
  if (!category && !service) return [];
  return consultantsFor(market, week, 2, category, service, specialty);
}

const TOOL_FIELDS = "id, slug, title, summary, resource_format, resource_categories(name)";

function toolCard(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    format: row.resource_format,
    category: row.resource_categories?.name || toolTopic(row.slug),
  };
}

export const getApprovedToolsBySlugs = cachedList("project-tools", async (slugs) => {
  if (!slugs.length) return [];
  const { data, error } = await supabasePublicServer().from("resources")
    .select(TOOL_FIELDS).eq("status", "approved").in("slug", slugs);
  if (error) throw error;
  const bySlug = new Map(data.map((row) => [row.slug, toolCard(row)]));
  return [...new Set(slugs)].map((slug) => bySlug.get(slug)).filter(Boolean);
});

// Vault resources have no market field. Require positive oil & gas evidence or
// a curated cross-market tool, never a general fallback from the mining pool.
const OIL_GAS_TERMS = ["oil", "gas", "petroleum", "wellbore", "subsea", "LNG", "hydrocarbon"];
const OIL_GAS_TEXT = /\b(oil (?:&|and) gas|natural gas|oilfields?|gasfields?|petroleum|wellbores?|subsea|lng|hydrocarbons?)\b/i;
const MINING_TEXT = /\b(mines?|mining|minerals?|open[ -]pit|blasting|ore|tailings)\b/i;

function matchesMarket(row, market) {
  if (market === "both") return true;
  const text = [row.title, row.summary, row.resource_categories?.name].join(" ");
  const shared = CROSS_MARKET_TOOL_SLUGS.includes(row.slug);
  if (market === "oil_gas") return !MINING_TEXT.test(text) && (shared || OIL_GAS_TEXT.test(text));
  return shared || !OIL_GAS_TEXT.test(text) || MINING_TEXT.test(text);
}

const previewUrl = unstable_cache(async (bucket, path) => {
  const { data, error } = await supabasePublicServer().storage.from(bucket).createSignedUrl(path, 86400, {
    transform: { width: 640, height: 360, resize: "cover", quality: 75 },
  });
  if (error) throw error;
  return data?.signedUrl || null;
}, ["home-tool-preview"], { revalidate: 3600 });

export const getHomeToolPool = cachedList("tool-pool", async (market) => {
  const sb = supabasePublicServer();
  const value = normaliseSiteMarket(market);
  let query = sb.from("resources")
    .select(`${TOOL_FIELDS}, resource_images(bucket_name, object_path)`)
    .eq("status", "approved")
    .order("is_featured", { ascending: false })
    .order("approved_at", { ascending: false, nullsFirst: false })
    .order("id")
    .limit(36)
    .order("sort_order", { referencedTable: "resource_images" })
    .limit(1, { referencedTable: "resource_images" });
  if (value === "oil_gas") {
    query = query.or([
      `slug.in.(${CROSS_MARKET_TOOL_SLUGS.join(",")})`,
      ...OIL_GAS_TERMS.flatMap((term) => [`title.ilike.*${term}*`, `summary.ilike.*${term}*`]),
    ].join(","));
  }
  const { data, error } = await query;
  if (error) throw error;
  return data.filter((row) => matchesMarket(row, value)).map((row) => ({
    ...toolCard(row), image: row.resource_images?.[0] || null,
  }));
});

export async function getHomeTools(market, week, pool = getHomeToolPool(market)) {
  const selected = selectWeeklyItems(await pool, week);
  return Promise.all(selected.map(async ({ image, ...tool }) => ({
    ...tool,
    previewUrl: image?.object_path ? await previewUrl(image.bucket_name, image.object_path).catch(() => null) : null,
  })));
}

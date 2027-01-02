import { perthToday } from "@/lib/jobAvailability.mjs";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import { getSupabaseServiceRoleKey } from "@/lib/supabaseEnv";
import { hasSupabasePublicConfig } from "@/lib/supabaseEnv";
import { siteUrl } from "@/lib/siteUrl";
import { consultantPublicPath, isUuid } from "@/lib/consultantUrls";
import { landingPages } from "@/app/landing/registry";
import { REPORTS, reportPath } from "@/lib/intelligence/reports";

export const revalidate = 3600; // 1h, so jobs drop out soon after they close

export default async function sitemap() {
  const core = [
    "/",
    "/consultants",
    "/jobs",
    "/talenthub",
    "/about",
    "/terms",
    "/privacy",
    "/landing",
    "/vault",
    "/vault/resources",
    "/vault/resources/directory",
    "/intelligence",
    "/intelligence/reports",
    "/intelligence/data",
    "/intelligence/reserves",
    "/intelligence/sources",
  ].map((p) => ({
    url: siteUrl(p),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const landingEntries = landingPages.map((page) => ({
    url: siteUrl(`/landing/${page.slug}`),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const reportEntries = REPORTS.filter((report) => report.publishedAt).map((report) => ({
    url: siteUrl(reportPath(report.slug)),
    lastModified: report.corrections.at(-1)?.date || report.publishedAt,
  }));
  const publicEntries = [...core, ...landingEntries, ...reportEntries];

  if (!hasSupabasePublicConfig()) {
    return publicEntries;
  }

  const sb = supabasePublicServer();

  async function loadConsultantsViaRpc(client) {
    const output = [];
    const seen = new Set();
    const markets = ["mining", "oil_gas"];

    for (const market of markets) {
      let page = 1;

      for (;;) {
        const { data, error } = await client.rpc("get_consultants_directory_page", {
          p_service_slug: null,
          p_category_slug: null,
          p_q: null,
          p_provider_kind: null,
          p_page: page,
          p_page_size: 200,
          p_seed_bucket: "0",
          p_market: market,
          p_country_code: null,
          p_global_region: null,
          p_profile_surface: "consultant",
        });

        if (error) throw error;

        const rows = Array.isArray(data) ? data : [];
        if (!rows.length) break;

        rows.forEach(({ has_next, ...consultant }) => {
          if (!consultant?.id || seen.has(consultant.id)) return;
          seen.add(consultant.id);
          output.push(consultant);
        });

        const hasNext = Boolean(rows[0]?.has_next);
        if (!hasNext) break;
        page += 1;
      }
    }

    return output;
  }

  let consultants = [];
  let jobs = [];
  let resources = [];

  try {
    try {
      consultants = await loadConsultantsViaRpc(sb);
    } catch (error) {
      console.error("Unable to load consultants for sitemap via public RPC", error);

      if (getSupabaseServiceRoleKey()) {
        try {
          consultants = await loadConsultantsViaRpc(supabaseAdminClient());
        } catch (adminError) {
          console.error("Unable to load consultants for sitemap via admin RPC", adminError);
        }
      }
    }

    const { data: jobsData, error: jobsError } = await sb
      .from("jobs")
      .select("id, created_at")
      .or("listing_type.eq.Public,listing_type.eq.Both")
      .eq("status", "open")
      .gte("close_date", perthToday());

    if (jobsError) {
      console.error("Unable to load jobs for sitemap", jobsError);
    } else {
      jobs = jobsData || [];
    }
  } catch (error) {
    console.error("Unable to load core dynamic sitemap data", error);
    return publicEntries;
  }

  try {
    const pageSize = 1000;
    let lastId = null;
    for (;;) {
      let query = sb
        .from("resources")
        .select("id")
        .eq("status", "approved")
        .order("id", { ascending: true })
        .limit(pageSize);
      if (lastId) query = query.gt("id", lastId);
      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) break;
      resources.push(...data);
      lastId = data[data.length - 1].id;
    }
  } catch (error) {
    console.error("Unable to load Vault resources for sitemap", error);
    resources = [];
  }

  const consultantEntries = consultants
    .filter((consultant) => {
      const slug = String(consultant?.slug || "").trim();
      return slug && !isUuid(slug);
    })
    .map((consultant) => ({
      url: siteUrl(consultantPublicPath(consultant)),
      ...(consultant.updated_at ? { lastModified: new Date(consultant.updated_at) } : {}),
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  const jobEntries = jobs.map((job) => ({
    url: siteUrl(`/jobs/${job.id}`),
    ...(job.created_at ? { lastModified: new Date(job.created_at) } : {}),
    changeFrequency: "daily",
    priority: 0.6,
  }));

  const resourceEntries = resources.map((resource) => ({
    url: siteUrl(`/vault/${resource.id}`),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...publicEntries, ...consultantEntries, ...jobEntries, ...resourceEntries];
}

import { unstable_cache } from "next/cache";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { pickConsultantLogoUrl, toLogoThumbnailUrl } from "@/lib/consultantLogo";

const TICKER_SIZE = 30;

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const loadTickerConsultancies = unstable_cache(
  async () => {
    const { data, error } = await supabasePublicServer()
      .from("consultants")
      .select("id, display_name, company, metadata")
      .eq("status", "approved")
      .eq("visibility", "public");
    if (error) throw error;

    const eligible = (data || [])
      .map((row) => {
        const logoUrl = pickConsultantLogoUrl(row.metadata);
        const name = (row.display_name || row.company || "").trim();
        if (!logoUrl || !name) return null;
        return { id: row.id, name, logoUrl: toLogoThumbnailUrl(logoUrl) };
      })
      .filter(Boolean);

    return shuffle(eligible).slice(0, TICKER_SIZE);
  },
  ["consultancy-ticker-v1"],
  { revalidate: 3600 }
);

/**
 * A random selection of public, approved profiles that have a logo, for the site-wide ticker.
 * Cached for an hour, so the selection rotates hourly and page loads never hit the database.
 * Failures throw inside the cache (so they are not cached) and render as no ticker here.
 */
export async function getTickerConsultancies() {
  try {
    return await loadTickerConsultancies();
  } catch (err) {
    console.error("consultancy ticker load failed:", err?.message || err);
    return [];
  }
}

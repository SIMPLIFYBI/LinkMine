import { getSupabaseUrl } from "@/lib/supabaseEnv";

function asObject(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

function buildStoragePublicUrl(supabaseUrl, bucket, path) {
  if (!supabaseUrl || !bucket || !path) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${String(path).replace(/^\//, "")}`;
}

/**
 * Resolve a consultant's logo URL from the various shapes `consultants.metadata` has used over time.
 * Returns null when no usable logo is recorded.
 */
export function pickConsultantLogoUrl(metadata, supabaseUrl = getSupabaseUrl()) {
  const m = asObject(metadata);
  if (!m) return null;

  const direct = m.logo_url || m.logoUrl;
  if (typeof direct === "string" && direct.startsWith("http")) return direct;

  const logoObj = asObject(m.logo) || asObject(m.branding?.logo) || asObject(m.profile?.logo);
  const nestedUrl = logoObj?.url || logoObj?.publicUrl;
  if (typeof nestedUrl === "string" && nestedUrl.startsWith("http")) return nestedUrl;

  const bucket = logoObj?.bucket || m.logo_bucket;
  const path = logoObj?.path || logoObj?.key || m.logo_path;
  if (bucket && path) return buildStoragePublicUrl(supabaseUrl, bucket, path);
  if (path) return buildStoragePublicUrl(supabaseUrl, "portfolio", path);

  return null;
}

/**
 * Turn a public Supabase Storage URL into a resized image URL (Supabase Image Transformations).
 * A ~290 KB original comes back as a ~2 KB WebP at 96px. Non-Supabase URLs are returned unchanged.
 */
export function toLogoThumbnailUrl(url, size = 96, supabaseUrl = getSupabaseUrl()) {
  if (!url || !supabaseUrl) return url || null;
  const base = supabaseUrl.replace(/\/$/, "");
  const publicPrefix = `${base}/storage/v1/object/public/`;
  if (!url.startsWith(publicPrefix)) return url;

  const objectPath = url.slice(publicPrefix.length).split("?")[0];
  const params = new URLSearchParams({ width: String(size), height: String(size), resize: "contain" });
  return `${base}/storage/v1/render/image/public/${objectPath}?${params}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return UUID_RE.test(String(value || ""));
}

export function consultantPublicSlug(consultant) {
  const slug = String(consultant?.slug || "").trim();
  if (slug) return slug;
  return String(consultant?.id || "").trim();
}

export function consultantPublicPath(consultant) {
  const slugOrId = consultantPublicSlug(consultant);
  return `/consultants/${encodeURIComponent(slugOrId)}`;
}

export function consultantPublicUrl(req, consultant, siteUrl) {
  return siteUrl(consultantPublicPath(consultant), req);
}

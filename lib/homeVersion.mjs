// The comparison URLs are local only. A release can opt out at build time.
export function isDiscoveryHome(version) {
  if (process.env.NODE_ENV === "development") {
    if (version === "classic") return false;
    if (version === "new") return true;
  }
  return process.env.NEXT_PUBLIC_YOUMINE_HOME !== "classic";
}

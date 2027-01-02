"use client";

import { ChevronDown } from "lucide-react";
import { normaliseSiteMarket, SITE_MARKET_COOKIE, siteMarketToUrlValue } from "@/lib/siteMarket";
import styles from "./IndustrySelect.module.css";

const labels = { both: "All industries", mining: "Mining", oil_gas: "Oil & Gas" };

export default function IndustrySelect({ market }) {
  const current = normaliseSiteMarket(market);

  function switchIndustry(event) {
    const next = normaliseSiteMarket(event.target.value);
    if (next === current) return;

    const url = new URL(window.location.href);
    const secure = url.protocol === "https:" ? "; Secure" : "";
    document.cookie = SITE_MARKET_COOKIE + "=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;

    // A service or category in one industry may have no equivalent in the other.
    if (url.pathname === "/consultants") {
      for (const key of ["service", "category", "page"]) url.searchParams.delete(key);
      if (next === "mining") url.searchParams.delete("market");
      else url.searchParams.set("market", siteMarketToUrlValue(next));
    }

    // Even with a URL fragment, refresh the server-rendered content and shared theme.
    if (url.href === window.location.href) window.location.reload();
    else window.location.assign(url.href);
  }

  return (
    <label className={styles.picker} data-industry={current}>
      <span aria-hidden="true">{labels[current]}</span>
      <ChevronDown size={15} aria-hidden="true" />
      <select aria-label="Industry preference" value={current} onChange={switchIndustry}>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}

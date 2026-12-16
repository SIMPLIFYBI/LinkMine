"use client";

import { usePathname } from "next/navigation";
import ConsultancyTicker from "@/app/components/ConsultancyTicker.client";

export default function ConditionalTicker({ items }) {
  const pathname = usePathname();

  if (
    !items?.length ||
    pathname?.startsWith("/vault") ||
    pathname?.startsWith("/talenthub") ||
    pathname?.startsWith("/admin/intelligence") ||
    pathname?.startsWith("/intelligence")
  ) {
    return null;
  }

  return (
    <div className="relative">
      <ConsultancyTicker items={items} />
      <div
        aria-hidden="true"
        className="site-market-header-accent absolute -bottom-px left-0 h-px w-full"
      />
    </div>
  );
}

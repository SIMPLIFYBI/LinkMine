"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

function hrefWithTab(pathname, searchParams, tab) {
  const params = new URLSearchParams(searchParams?.toString() || "");
  params.set("tab", tab);
  params.delete("status");
  return `${pathname}?${params.toString()}`;
}

export default function Tabs({ active }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabs = [
    { key: "consultants", label: "Review" },
    { key: "jobs", label: "Jobs" },
    { key: "events", label: "Events" },
    { key: "landing-pages", label: "Landing Pages" },
    { key: "dev-tools", label: "Dev Tools" },
  ];

  return (
    <div className="border-b border-white/10">
      <nav aria-label="Admin sections" className="mx-auto flex max-w-7xl flex-wrap gap-x-1 px-3 sm:gap-x-3 sm:px-5">
        {tabs.map((t) => {
          const isActive = active === t.key;
          return (
            <Link
              key={t.key}
              aria-current={isActive ? "page" : undefined}
              href={hrefWithTab(pathname, searchParams, t.key)}
              className={[
                "px-3 py-2 text-sm transition-colors",
                isActive
                  ? "text-white border-b-2 border-white"
                  : "text-slate-400 hover:text-white",
              ].join(" ")}
              scroll={false}
            >
              {t.label}
            </Link>
          );
        })}

        <Link
          href="/vault"
          className="px-3 py-2 text-sm text-sky-300 transition-colors hover:text-sky-200"
        >
          Vault
        </Link>
      </nav>
    </div>
  );
}


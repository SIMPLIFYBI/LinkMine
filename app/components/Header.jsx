"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { isDiscoveryHome } from "@/lib/homeVersion.mjs";
import navTabs from "./navTabs";
import UserPill from "./UserPill";
import Logo from "@/app/components/Logo";
import VaultLogo from "@/app/components/VaultLogo";
import { useTheme } from "@/app/components/ThemeProvider";
import MarketToggle from "@/app/components/MarketToggle.client";

export default function Header({ currentMarket = "mining" }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const discovery = pathname === "/" && isDiscoveryHome(params?.get("home"));
  const { theme } = useTheme();
  const isLight = theme === "light";
  const isTalentHub = pathname === "/talenthub" || pathname?.startsWith("/talenthub/");
  const isMarketplaceRoute =
    pathname === "/vault" ||
    pathname?.startsWith("/vault/") ||
    pathname === "/marketplace" ||
    pathname?.startsWith("/marketplace/");
  const vaultLogoNeutralFill = isLight ? "#090D12" : "#FFFFFF";

  function triggerMarketplaceSearchToggle() {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("vault:search-toggle"));
  }

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <div
        className={isLight
          ? "border-b border-slate-200/80 bg-white/78 backdrop-blur-xl shadow-[0_1px_0_0_rgba(148,163,184,0.18)]"
          : "border-b border-white/10 bg-slate-950/60 backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,0.06)]"}
      >
        <div className={`mx-auto flex h-(--site-header-row-height) max-w-screen-xl items-center ${discovery ? "gap-1.5 px-2.5 min-[375px]:gap-3 min-[375px]:px-4" : "gap-3 px-4"}`}>
          {/* Left */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {isMarketplaceRoute ? (
              <VaultLogo className="w-[230px] sm:w-[300px]" neutralFill={vaultLogoNeutralFill} />
            ) : (
              <>
                <Logo className="select-none" variant={currentMarket === "both" ? "split-both" : "default"} />
                {!isTalentHub && <MarketToggle market={currentMarket} compact={discovery} />}
              </>
            )}
          </div>

          {/* Center (desktop) */}
          <nav className={`hidden flex-1 items-center justify-center gap-1 ${discovery ? "lg:flex xl:gap-3" : "md:flex lg:gap-3 xl:gap-6"}`}>
            {(navTabs ?? []).map((t) => {
              const active = pathname === t.href || pathname?.startsWith(t.href + "/");
              const Icon = t.icon;

              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "relative inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-medium tracking-tight transition",
                    discovery ? "xl:px-2.5" : "lg:px-2.5",
                    isLight ? "text-slate-600 hover:text-slate-950 hover:bg-slate-100/80" : "text-slate-300 hover:text-white",
                    active
                      ? (isLight
                          ? "nav-active-pill border"
                          : "text-white")
                      : "",
                    // underline accent
                    active
                      ? (isLight
                          ? "after:hidden"
                          : "after:absolute after:left-0 after:right-0 after:-bottom-2 after:h-px after:bg-gradient-to-r after:from-sky-400 after:to-indigo-400 after:opacity-100")
                      : "after:absolute after:left-0 after:right-0 after:-bottom-2 after:h-px after:bg-white/0 after:opacity-0 hover:after:bg-white/20 hover:after:opacity-100",
                  ].join(" ")}
                >
                  {Icon && <Icon size={17} aria-hidden="true" />}
                  <span className={Icon ? "sr-only lg:not-sr-only" : undefined}>{t.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right */}
          <div className="ml-auto flex items-center gap-2">
            {isMarketplaceRoute ? (
              <button
                type="button"
                onClick={triggerMarketplaceSearchToggle}
                className={[
                  "inline-flex h-9 w-9 items-center justify-center rounded-full border transition md:hidden",
                  isLight
                    ? "border-slate-300/80 bg-white/80 text-slate-700 hover:border-sky-300/70 hover:text-sky-700"
                    : "border-white/15 bg-white/[0.06] text-slate-200 hover:border-sky-300/50 hover:text-white",
                ].join(" ")}
                aria-label="Toggle vault search"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </button>
            ) : null}
            <UserPill compact={discovery} />
          </div>
        </div>
      </div>
    </header>
  );
}



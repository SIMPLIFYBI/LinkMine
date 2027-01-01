"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ellipsis, X } from "lucide-react";
import navTabs from "./navTabs";
import { useTheme } from "@/app/components/ThemeProvider";
import { isDiscoveryHome } from "@/lib/homeVersion.mjs";

function Icon({ name, active, className }) {
  const cls = className ?? (active ? "text-white" : "text-slate-300");
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", className: cls, "aria-hidden": true };

  switch (name) {
    case "home":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 10v10h14V10" />
        </svg>
      );
    case "briefcase":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 6h4a2 2 0 0 1 2 2v2H8V8a2 2 0 0 1 2-2Z" />
          <path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8Z" />
        </svg>
      );
    case "vault":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 8 7-4 7 4-7 4-7-4Z" />
          <path d="M5 8v8l7 4 7-4V8" />
          <path d="M12 12v8" />
          <path d="m8 15 4 2 4-2" />
        </svg>
      );
    case "users":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="3" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a3 3 0 0 1 0 5.74" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2v4M16 2v4" />
          <path d="M3 10h18" />
          <path d="M5 6h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" />
        </svg>
      );
    case "pulse":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12h4l2-6 4 12 2-6h6" />
        </svg>
      );
    case "info":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      );
    case "user":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21a8 8 0 1 0-16 0" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    default:
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M12 4h9" />
          <path d="M3 12h18" />
        </svg>
      );
  }
}

function pickIconForTab(tab) {
  const href = String(tab?.href || "").toLowerCase();
  const label = String(tab?.label || "").toLowerCase();

  if (href === "/" || label.includes("home")) return "home";
  if (href.includes("vault") || label.includes("vault")) return "vault";
  if (href.includes("jobs") || label.includes("job")) return "briefcase";
  if (href.includes("consultant") || label.includes("consultant")) return "users";
  if (href.includes("whats-on") || href.includes("what") || label.includes("what")) return "calendar";
  if (href.includes("activity") || label.includes("activity")) return "pulse";
  if (href.includes("account") || label.includes("account")) return "user";
  if (href.includes("about") || label.includes("about")) return "info";
  return "home";
}

export default function MobileNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (pathname === "/" && isDiscoveryHome(searchParams.get("home"))) {
    return <DiscoveryMobileNav key={searchParams.toString()} />;
  }
  return <ClassicMobileNav pathname={pathname} />;
}

const primaryPaths = new Set(["/", "/vault", "/jobs", "/consultants"]);
const primaryTabs = navTabs.filter((tab) => primaryPaths.has(tab.href));
const moreTabs = navTabs.filter((tab) => !primaryPaths.has(tab.href));
const tabStyle = "flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold leading-none text-slate-300 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-cyan-300";

function DiscoveryMobileNav() {
  const [open, setOpen] = useState(false);
  const disclosure = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event) {
      if (!disclosure.current?.contains(event.target)) setOpen(false);
    }
    function handleEscape(event) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div className="h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden">
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-xl backdrop-blur-xl"
      >
        <div className="grid h-14 grid-cols-5 gap-1 p-1">
          {primaryTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.href === "/" ? "page" : undefined}
              className={`${tabStyle} aria-[current=page]:bg-cyan-300/10 aria-[current=page]:text-cyan-200`}
            >
              <Icon name={pickIconForTab(tab)} className="size-5" />
              {tab.href === "/consultants" ? "Experts" : tab.label}
            </Link>
          ))}
          <div ref={disclosure} className="relative min-w-0">
            <button
              type="button"
              ref={trigger}
              aria-expanded={open}
              aria-controls="home-mobile-more"
              onClick={() => setOpen((previous) => !previous)}
              className={`${tabStyle} size-full aria-expanded:bg-white/10 aria-expanded:text-white`}
            >
              {open ? <X size={20} aria-hidden="true" /> : <Ellipsis size={20} aria-hidden="true" />}
              More
            </button>
            <ul
              id="home-mobile-more"
              hidden={!open}
              className="absolute bottom-full right-1 mb-3 max-h-[calc(100dvh-5rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] w-48 max-w-[90vw] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-slate-900 p-1.5 shadow-2xl"
            >
              {moreTabs.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300"
                  >
                    {tab.icon ? <tab.icon size={18} aria-hidden="true" /> : <Icon name={pickIconForTab(tab)} />}
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </nav>
    </div>
  );
}

function ClassicMobileNav({ pathname }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const scrollerRef = useRef(null);
  const rafRef = useRef(null);

  const [leftFade, setLeftFade] = useState(0);
  const [rightFade, setRightFade] = useState(0);

  const isActive = (href) => pathname === href || pathname?.startsWith(href + "/");

  function computeFades() {
    const el = scrollerRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = Math.max(0, el.scrollLeft);
    const remainingRight = Math.max(0, maxScroll - left);

    // how quickly the edge fade appears/disappears
    const FADE_PX = 72;

    const l = maxScroll <= 0 ? 0 : Math.max(0, Math.min(1, left / FADE_PX));
    const r = maxScroll <= 0 ? 0 : Math.max(0, Math.min(1, remainingRight / FADE_PX));

    setLeftFade(l);
    setRightFade(r);
  }

  function schedule() {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      computeFades();
    });
  }

  useEffect(() => {
    computeFades();
    const el = scrollerRef.current;
    if (!el) return;

    const onScroll = () => schedule();
    el.addEventListener("scroll", onScroll, { passive: true });

    const onResize = () => schedule();
    window.addEventListener("resize", onResize);

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden">
      {/* glass shell */}
      <div className={isLight ? "border-t border-slate-200/80 bg-white/78 backdrop-blur-xl shadow-[0_-12px_48px_-28px_rgba(148,163,184,0.35)]" : "border-t border-white/10 bg-slate-950/55 backdrop-blur-xl shadow-[0_-12px_48px_-28px_rgba(0,0,0,0.6)]"}>
        <div className="mx-auto max-w-screen-xl">
          <div className="relative h-14">
            {/* edge fades (no arrow overlay) */}
            <div
              className={isLight ? "pointer-events-none absolute left-0 top-0 h-full w-10 bg-gradient-to-r from-white/90 to-transparent transition-opacity" : "pointer-events-none absolute left-0 top-0 h-full w-10 bg-gradient-to-r from-slate-950/80 to-transparent transition-opacity"}
              style={{ opacity: leftFade }}
            />
            <div
              className={isLight ? "pointer-events-none absolute right-0 top-0 h-full w-10 bg-gradient-to-l from-white/90 to-transparent transition-opacity" : "pointer-events-none absolute right-0 top-0 h-full w-10 bg-gradient-to-l from-slate-950/80 to-transparent transition-opacity"}
              style={{ opacity: rightFade }}
            />

            <div
              ref={scrollerRef}
              onScroll={schedule}
              className="no-scrollbar flex h-full items-center gap-1 overflow-x-auto px-2"
            >
              {(navTabs ?? []).map((tab) => {
                const active = isActive(tab.href);
                const TabIcon = tab.icon;

                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "relative flex-none",
                      "h-12 w-[76px]",
                      "rounded-xl",
                      "grid place-items-center",
                      "transition",
                      active
                        ? isLight
                          ? "bg-sky-100/90 ring-1 ring-sky-200"
                          : "bg-white/[0.08] ring-1 ring-white/15"
                        : isLight
                          ? "bg-transparent hover:bg-slate-100/85"
                          : "bg-transparent hover:bg-white/[0.06]",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50",
                    ].join(" ")}
                  >
                    <div className="flex flex-col items-center justify-center leading-none">
                      <div className="relative">
                        {TabIcon ? (
                          <TabIcon size={18} aria-hidden="true" className={active && isLight ? "text-slate-900" : "text-slate-300"} />
                        ) : (
                          <Icon name={pickIconForTab(tab)} active={active} />
                        )}
                        {/* removed the active blue dot */}
                      </div>

                      <div
                        className={[
                          "mt-1 text-[10px] font-semibold tracking-tight",
                          active ? (isLight ? "text-slate-900" : "text-white") : (isLight ? "text-slate-500" : "text-slate-300"),
                        ].join(" ")}
                      >
                        {tab.label}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* safe-area */}
          <div className="pb-[env(safe-area-inset-bottom)]" />
        </div>
      </div>
    </nav>
  );
}

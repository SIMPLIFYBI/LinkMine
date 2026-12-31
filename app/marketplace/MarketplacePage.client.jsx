"use client";

import Link from "next/link";
import ResourceLink from "./ResourceLink.client.jsx";
import ResourceOwnerBadge from "./ResourceOwnerBadge.client.jsx";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowRight24Regular } from "@fluentui/react-icons/svg/arrow-right";
import { RESOURCE_FORMAT_LABELS, ResourceFormatGlyph } from "./ResourceFormat.jsx";
import { useAuth } from "@/app/components/AuthProvider";
import { formatResourceBytes } from "@/lib/resourceHub";

const DEFAULT_RESOURCE_FORM = {
  title: "",
  categoryId: "",
  resourceType: "hosted",
  resourceFormat: "generic",
  summary: "",
  description: "",
  sourceUrl: "",
  tagIds: [],
  submitForReview: false,
};

const DEFAULT_REQUEST_FORM = {
  title: "",
  specifications: "",
  bountyCents: "",
};

const MAX_RESOURCE_PREVIEW_IMAGES = 3;
const MAX_RESOURCE_PREVIEW_IMAGE_BYTES = 5 * 1024 * 1024;
const DISCOVER_INITIAL_FETCH_LIMIT = 20;
const DEFAULT_DISCOVER_FILTER = { search: "", categoryId: "" };

function normalizePrimaryTab(value) {
  const allowedTabs = new Set(["discover", "submit", "requests", "account"]);
  return allowedTabs.has(value) ? value : "discover";
}

const RESOURCE_FORMAT_OPTIONS = [
  { value: "website", label: "Website" },
  { value: "repository", label: "Repository" },
  { value: "excel", label: "Excel" },
  { value: "word", label: "Word" },
  { value: "powerpoint", label: "PowerPoint" },
  { value: "script", label: "Script / Code" },
  { value: "app", label: "Application" },
  { value: "pdf", label: "PDF" },
  { value: "generic", label: "Generic resource" },
];

const RESOURCE_TYPE_OPTIONS = [
  {
    value: "hosted",
    title: "Hosted pack",
    description: "Upload a file to vault storage so people access the pack directly in the platform.",
    hint: "Best for templates, docs, code packs, and downloadable bundles.",
  },
  {
    value: "external",
    title: "External source",
    description: "Share a trusted URL for content hosted on another platform.",
    hint: "Best for websites, repositories, and public data portals.",
  },
];

async function readJson(response) {
  const raw = await response.text();
  let body = {};
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = {};
    }
  }
  if (!response.ok) {
    throw new Error(body?.error || body?.message || raw || `Request failed (${response.status}).`);
  }
  return body;
}

const API_TIMEOUT_MS = 15000;

async function withTimeout(path, options) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    return await fetch(path, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("Request timed out. Please try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function apiGet(path) {
  const response = await withTimeout(path, { cache: "no-store" });
  return readJson(response);
}

async function apiSend(path, method, payload, isFormData = false) {
  const response = await withTimeout(path, {
    method,
    headers: isFormData ? undefined : { "Content-Type": "application/json" },
    body: payload == null ? undefined : isFormData ? payload : JSON.stringify(payload),
  });
  return readJson(response);
}

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusTone(status) {
  if (status === "approved" || status === "paid" || status === "active" || status === "available" || status === "accepted") {
    return "border-emerald-400/30 bg-emerald-500/10 text-emerald-100";
  }
  if (status === "pending" || status === "draft" || status === "submitted") {
    return "border-amber-400/30 bg-amber-500/10 text-amber-100";
  }
  if (status === "rejected" || status === "failed" || status === "cancelled" || status === "disabled" || status === "withdrawn") {
    return "border-red-400/30 bg-red-500/10 text-red-100";
  }
  return "border-cyan-400/30 bg-cyan-500/10 text-cyan-100"; 
}

const RESOURCE_TYPE_COLORWAY = {
  hosted: { base: 206, accent: 248, glow: 180 },
  external: { base: 24, accent: 346, glow: 52 },
};

const RESOURCE_FORMAT_COLORWAY = {
  website: { base: 191, accent: 204, glow: 188 },
  repository: { base: 156, accent: 173, glow: 148 },
  excel: { base: 128, accent: 96, glow: 112 },
  word: { base: 216, accent: 236, glow: 206 },
  powerpoint: { base: 24, accent: 40, glow: 32 },
  script: { base: 268, accent: 304, glow: 286 },
  app: { base: 336, accent: 351, glow: 324 },
  pdf: { base: 5, accent: 350, glow: 14 },
  generic: { base: 210, accent: 222, glow: 198 },
};

function hashString(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 360;
  }
  return hash;
}

function getResourceArtwork(resource) {
  const formatKey = resource?.resourceFormat || "generic";
  const palette = RESOURCE_FORMAT_COLORWAY[formatKey] || RESOURCE_TYPE_COLORWAY[resource?.resourceType] || RESOURCE_TYPE_COLORWAY.hosted;
  const typeBias = resource?.resourceType === "external" ? 12 : 0;
  const driftSeed = `${resource?.category?.name || "general"}-${resource?.title || "resource"}`;
  const drift = (hashString(driftSeed) % 28) - 14;
  const hue = (palette.base + drift + typeBias + 360) % 360;
  const accentHue = (palette.accent + Math.round(drift * 0.7) + Math.round(typeBias * 0.55) + 360) % 360;
  const glowHue = (palette.glow + Math.round(drift * 0.5) + Math.round(typeBias * 0.45) + 360) % 360;

  return {
    heroBackground: `radial-gradient(circle at 18% 18%, hsla(${glowHue}, 78%, 66%, 0.32), transparent 34%), linear-gradient(135deg, hsla(${hue}, 72%, 54%, 0.92), hsla(${accentHue}, 72%, 32%, 0.78) 58%, rgba(15,23,42,0.96) 100%)`,
    spotlightBackground: `radial-gradient(circle at 78% 22%, hsla(${glowHue}, 88%, 72%, 0.34), transparent 30%), linear-gradient(135deg, hsla(${hue}, 70%, 46%, 0.96), hsla(${accentHue}, 70%, 42%, 0.84))`,
    panelBackground: `radial-gradient(circle at 28% 32%, hsla(${glowHue}, 92%, 74%, 0.36), transparent 24%), radial-gradient(circle at 72% 68%, hsla(${hue}, 94%, 68%, 0.24), transparent 22%), linear-gradient(145deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04))`,
    cardBackground: `radial-gradient(circle at 20% 16%, hsla(${glowHue}, 90%, 72%, 0.28), transparent 28%), linear-gradient(145deg, hsla(${hue}, 58%, 44%, 0.94), hsla(${accentHue}, 64%, 26%, 0.84))`,
    chipBackground: `linear-gradient(135deg, hsla(${glowHue}, 90%, 86%, 0.95), hsla(${hue}, 86%, 70%, 0.88))`,
    outline: `hsla(${glowHue}, 86%, 78%, 0.42)`,
  };
}

function MobileSidebarTabButton({ active, label, icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
        active
          ? "border-sky-300/45 bg-white text-slate-950 shadow-[0_14px_34px_-22px_rgba(255,255,255,0.85)]"
          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white",
      ].join(" ")}
    >
      {icon ? (
        <span className="inline-flex h-4.5 w-4.5 items-center justify-center">
          <MarketplaceNavIcon name={icon} active={active} />
        </span>
      ) : null}
      <span className="text-[13px] font-semibold leading-none">{label}</span>
    </button>
  );
}

function MarketplaceNavIcon({ name, active }) {
  const stroke = active ? "currentColor" : "rgba(148,163,184,0.95)";

  if (name === "discover") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M6.5 10.5V20h11V10.5" />
      </svg>
    );
  }

  if (name === "submit") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3.5h6l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" />
        <path d="M13 3.5V8h4" />
        <path d="M9 13h6" />
        <path d="M12 10v6" />
      </svg>
    );
  }

  if (name === "requests") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 8h10" />
        <path d="M7 12h7" />
        <path d="M7 16h6" />
        <path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4 3v-5H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
      </svg>
    );
  }

  if (name === "review") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="m9 12 2 2 4-5" />
        <path d="M12 3l7 3v5c0 5-3.4 8.4-7 10-3.6-1.6-7-5-7-10V6l7-3Z" />
      </svg>
    );
  }

  if (name === "library") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5.5 5.5h3v13h-3z" />
        <path d="M10.5 4.5h3v14h-3z" />
        <path d="m16.5 6 2.5-.5 1.5 12.5-2.5.5z" />
      </svg>
    );
  }

  if (name === "orders") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7.5h16" />
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M7 15h4" />
        <path d="M15 15h2" />
      </svg>
    );
  }

  if (name === "creators") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="3.25" />
        <path d="M5 19c1.6-2.7 4.1-4 7-4s5.4 1.3 7 4" />
      </svg>
    );
  }

  if (name === "payouts") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18" />
        <path d="M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 3 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3" />
      </svg>
    );
  }

  return null;
}

function SidebarTabButton({ active, label, icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group relative flex w-full flex-col items-center justify-center gap-1 rounded-[15px] border px-1 py-2 text-center transition",
        active
          ? "border-slate-200/80 bg-white text-sky-600 shadow-[0_18px_45px_-34px_rgba(255,255,255,0.95)]"
          : "border-transparent bg-transparent text-slate-300 hover:border-white/10 hover:bg-white/[0.05] hover:text-white",
      ].join(" ")}
    >
      <span
        className={[
          "absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-full transition",
          active ? "bg-sky-500 opacity-100" : "bg-transparent opacity-0 group-hover:opacity-40",
        ].join(" ")}
      />
      <span className={["flex h-9 w-9 items-center justify-center rounded-[13px] border transition", active ? "border-sky-100 bg-sky-50" : "border-white/10 bg-white/[0.04] group-hover:border-white/20 group-hover:bg-white/[0.08]"].join(" ")}>
        <MarketplaceNavIcon name={icon} active={active} />
      </span>
      <span className={`text-[9px] font-medium leading-[1.05] ${active ? "text-slate-700" : "text-slate-400 group-hover:text-slate-200"}`}>{label}</span>
    </button>
  );
}

function SectionCard({ title, subtitle, actions, children }) {
  const hasHeader = title || subtitle || actions;

  return (
    <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.035))] shadow-[0_30px_80px_-44px_rgba(0,0,0,0.75)] backdrop-blur-sm ring-1 ring-white/10">
      {hasHeader ? (
        <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            {title ? <div className="text-lg font-semibold text-white">{title}</div> : null}
            {subtitle ? <div className="mt-1 text-sm text-slate-300">{subtitle}</div> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function AccountTopTab({ active, label, meta, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group min-w-[132px] rounded-[20px] border px-4 py-3 text-left transition",
        active
          ? "border-white/20 bg-white text-slate-950 shadow-[0_20px_50px_-34px_rgba(255,255,255,0.8)]"
          : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/20 hover:bg-white/[0.08]",
      ].join(" ")}
    >
      <div className={active ? "text-[11px] uppercase tracking-[0.2em] text-slate-600" : "text-[11px] uppercase tracking-[0.2em] text-slate-400"}>{meta}</div>
      <div className={active ? "mt-2 text-sm font-semibold text-slate-950" : "mt-2 text-sm font-semibold text-white"}>{label}</div>
    </button>
  );
}

function StoreStat({ label, value, accent }) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-white/[0.08] p-5 backdrop-blur-sm">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="mt-3 flex items-end gap-2">
        <div className="text-3xl font-semibold text-white">{value}</div>
        <div className={`mb-1 h-2 w-16 rounded-full ${accent}`} />
      </div>
    </div>
  );
}

function Badge({ children, tone }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${tone}`}>
      {children}
    </span>
  );
}

const RESOURCE_FORMAT_THEME = {
  website: {
    chip: "border-cyan-300/30 bg-gradient-to-r from-cyan-500/25 to-sky-500/20 text-cyan-50",
    iconWrap: "border-cyan-200/40 bg-cyan-300/20",
    iconColor: "text-cyan-100",
  },
  repository: {
    chip: "border-emerald-300/30 bg-gradient-to-r from-emerald-500/25 to-teal-500/20 text-emerald-50",
    iconWrap: "border-emerald-200/40 bg-emerald-300/20",
    iconColor: "text-emerald-100",
  },
  excel: {
    chip: "border-green-300/30 bg-gradient-to-r from-green-500/25 to-lime-500/20 text-green-50",
    iconWrap: "border-green-200/40 bg-green-300/20",
    iconColor: "text-green-100",
  },
  word: {
    chip: "border-blue-300/30 bg-gradient-to-r from-blue-500/25 to-indigo-500/20 text-blue-50",
    iconWrap: "border-blue-200/40 bg-blue-300/20",
    iconColor: "text-blue-100",
  },
  powerpoint: {
    chip: "border-orange-300/30 bg-gradient-to-r from-orange-500/25 to-amber-500/20 text-orange-50",
    iconWrap: "border-orange-200/40 bg-orange-300/20",
    iconColor: "text-orange-100",
  },
  script: {
    chip: "border-violet-300/30 bg-gradient-to-r from-violet-500/25 to-fuchsia-500/20 text-violet-50",
    iconWrap: "border-violet-200/40 bg-violet-300/20",
    iconColor: "text-violet-100",
  },
  app: {
    chip: "border-pink-300/30 bg-gradient-to-r from-pink-500/25 to-rose-500/20 text-pink-50",
    iconWrap: "border-pink-200/40 bg-pink-300/20",
    iconColor: "text-pink-100",
  },
  pdf: {
    chip: "border-red-300/30 bg-gradient-to-r from-red-500/25 to-rose-500/20 text-red-50",
    iconWrap: "border-red-200/40 bg-red-300/20",
    iconColor: "text-red-100",
  },
  generic: {
    chip: "border-slate-300/30 bg-gradient-to-r from-slate-600/35 to-slate-500/20 text-slate-100",
    iconWrap: "border-slate-200/35 bg-slate-300/20",
    iconColor: "text-slate-100",
  },
};

function ResourceFormatChip({ format, className = "" }) {
  const safeFormat = format || "generic";
  const theme = RESOURCE_FORMAT_THEME[safeFormat] || RESOURCE_FORMAT_THEME.generic;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${className} ${theme.chip}`}>
      <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${theme.iconWrap}`}>
        <ResourceFormatGlyph format={safeFormat} className={`h-3.5 w-3.5 ${theme.iconColor}`} />
      </span>
      <span>{RESOURCE_FORMAT_LABELS[safeFormat] || RESOURCE_FORMAT_LABELS.generic}</span>
    </span>
  );
}

const RESOURCE_FORMAT_CARD_VARIANTS = {
  website: {
    orbClass: "-right-10 top-3 h-24 w-24 rounded-full border border-cyan-100/35 bg-cyan-200/18 backdrop-blur-md",
    blockClass: "bottom-[-10%] right-[14%] h-20 w-20 rotate-[16deg] rounded-[22px] border border-cyan-100/30 bg-cyan-950/24",
    homeTitleRowClass: "min-h-[3.4rem] pr-14 sm:min-h-[3.75rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[28ch] text-[13px] leading-5 text-slate-100/82 sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3.2rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[26ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[14.2rem] text-[1.35rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[17rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[30rem] text-[2rem] font-semibold tracking-tight text-white sm:text-[2.35rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[24rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured website",
  },
  repository: {
    orbClass: "-right-11 top-2 h-24 w-24 rounded-[28px] border border-emerald-100/30 bg-emerald-200/16 backdrop-blur-md",
    blockClass: "bottom-[-12%] right-[20%] h-16 w-24 -rotate-[11deg] rounded-[16px] border border-emerald-100/25 bg-emerald-950/26",
    homeTitleRowClass: "min-h-[3.4rem] pr-14 sm:min-h-[3.75rem]",
    homeSummaryClass: "mt-3 line-clamp-3 max-w-[24ch] text-[13px] leading-5 text-slate-100/82 sm:line-clamp-2 sm:max-w-[26ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3.2rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[22ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[13.2rem] text-[1.35rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[15.6rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[26rem] text-[2rem] font-semibold tracking-tight text-white sm:text-[2.35rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[21rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured repository",
  },
  excel: {
    orbClass: "-right-9 top-3 h-20 w-20 rounded-[20px] border border-green-100/32 bg-green-200/16 backdrop-blur-md",
    blockClass: "bottom-[-14%] right-[16%] h-20 w-20 rotate-[4deg] rounded-[12px] border border-green-100/24 bg-green-950/28",
    homeTitleRowClass: "min-h-[3.1rem] pr-14 sm:min-h-[3.45rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[24ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[25ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[2.9rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[21ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[12.6rem] text-[1.32rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[14.8rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[25rem] text-[1.94rem] font-semibold tracking-tight text-white sm:text-[2.2rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[20rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured spreadsheet",
  },
  word: {
    orbClass: "-right-10 top-3 h-24 w-24 rounded-full border border-blue-100/35 bg-blue-200/16 backdrop-blur-md",
    blockClass: "bottom-[-12%] right-[16%] h-16 w-24 rotate-[8deg] rounded-[20px] border border-blue-100/26 bg-blue-950/24",
    homeTitleRowClass: "min-h-[3.4rem] pr-14 sm:min-h-[3.75rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[27ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[29ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3.2rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-3 max-w-[25ch] text-sm leading-5 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[13.8rem] text-[1.35rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[16.8rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[29rem] text-[2rem] font-semibold tracking-tight text-white sm:text-[2.35rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[23rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured document",
  },
  powerpoint: {
    orbClass: "-right-8 top-3 h-20 w-20 rounded-full border border-orange-100/35 bg-orange-200/16 backdrop-blur-md",
    blockClass: "bottom-[-10%] right-[14%] h-[4.5rem] w-[5.5rem] -rotate-[14deg] rounded-[16px] border border-orange-100/26 bg-orange-950/26",
    homeTitleRowClass: "min-h-[3.2rem] pr-14 sm:min-h-[3.55rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[23ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[24ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[20ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[12.8rem] text-[1.32rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[15.2rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[25.5rem] text-[1.95rem] font-semibold tracking-tight text-white sm:text-[2.22rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[20.5rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured slide pack",
  },
  script: {
    orbClass: "-right-10 top-2 h-24 w-24 rounded-[24px] border border-violet-100/34 bg-violet-200/16 backdrop-blur-md",
    blockClass: "bottom-[-14%] right-[18%] h-[4.5rem] w-20 rotate-[24deg] rounded-[12px] border border-violet-100/24 bg-violet-950/30",
    homeTitleRowClass: "min-h-[3.1rem] pr-14 sm:min-h-[3.5rem]",
    homeSummaryClass: "mt-3 line-clamp-3 max-w-[24ch] text-[13px] leading-5 text-slate-100/82 sm:line-clamp-2 sm:max-w-[25ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[2.9rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[21ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[12.5rem] text-[1.32rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[15rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[25rem] text-[1.94rem] font-semibold tracking-tight text-white sm:text-[2.2rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[20rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured script",
  },
  app: {
    orbClass: "-right-10 top-3 h-[5.5rem] w-[5.5rem] rounded-[26px] border border-pink-100/32 bg-pink-200/16 backdrop-blur-md",
    blockClass: "bottom-[-12%] right-[17%] h-20 w-16 -rotate-[18deg] rounded-[20px] border border-pink-100/25 bg-pink-950/26",
    homeTitleRowClass: "min-h-[3.4rem] pr-14 sm:min-h-[3.75rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[26ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[27ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3.2rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[23ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[13.6rem] text-[1.35rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[16.4rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[27rem] text-[2rem] font-semibold tracking-tight text-white sm:text-[2.28rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[22rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured",
  },
  pdf: {
    orbClass: "-right-9 top-3 h-[5.5rem] w-[5.5rem] rounded-full border border-red-100/34 bg-red-200/16 backdrop-blur-md",
    blockClass: "bottom-[-12%] right-[15%] h-20 w-[4.5rem] rotate-[10deg] rounded-[14px] border border-red-100/26 bg-red-950/28",
    homeTitleRowClass: "min-h-[3.25rem] pr-14 sm:min-h-[3.6rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[24ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[25ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-2 max-w-[21ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[13rem] text-[1.33rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[15.4rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[26rem] text-[1.97rem] font-semibold tracking-tight text-white sm:text-[2.24rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[21rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured PDF",
  },
  generic: {
    orbClass: "-right-9 top-4 h-24 w-24 rounded-full border border-white/12 bg-white/10 backdrop-blur-md",
    blockClass: "bottom-[-10%] right-[16%] h-20 w-20 rotate-12 rounded-[22px] border border-white/12 bg-slate-950/16",
    homeTitleRowClass: "min-h-[3.4rem] pr-14 sm:min-h-[3.75rem]",
    homeSummaryClass: "mt-3 line-clamp-2 max-w-[25ch] text-[13px] leading-5 text-slate-100/82 sm:max-w-[28ch] sm:text-sm sm:leading-6",
    railTitleRowClass: "min-h-[3.1rem] pr-12",
    railSummaryClass: "mt-2 line-clamp-3 max-w-[24ch] text-sm leading-6 text-slate-100/84",
    mobileHeroTitleClass: "mt-3.5 line-clamp-2 max-w-[13.5rem] text-[1.35rem] font-semibold leading-[1.08] text-white",
    mobileHeroSummaryClass: "mt-2 max-w-[16rem] line-clamp-2 text-[13px] leading-5 text-slate-100/84",
    heroTitleClass: "mt-3 max-w-[28rem] text-[2rem] font-semibold tracking-tight text-white sm:text-[2.35rem]",
    heroSummaryClass: "mt-3 line-clamp-2 max-w-[23rem] text-sm leading-5 text-slate-100/85 sm:text-[14px]",
    heroLabel: "Featured pack",
  },
};

function getResourceCardVariant(format) {
  const safeFormat = format || "generic";
  return RESOURCE_FORMAT_CARD_VARIANTS[safeFormat] || RESOURCE_FORMAT_CARD_VARIANTS.generic;
}

const HOME_CTA_CLASS = "inline-flex items-center justify-center rounded-full border border-sky-200/50 bg-sky-400 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-slate-950 shadow-[0_12px_26px_-14px_rgba(56,189,248,0.95)] transition duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-sky-200 hover:shadow-[0_18px_32px_-14px_rgba(56,189,248,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950";
const HOME_CTA_COMPACT_CLASS = "inline-flex items-center justify-center rounded-full border border-sky-200/50 bg-sky-400 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-950 shadow-[0_12px_26px_-14px_rgba(56,189,248,0.95)] transition duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-sky-200 hover:shadow-[0_18px_32px_-14px_rgba(56,189,248,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950";

function HomeResourceAction({ href, compact = false, className = "", tooltip, children }) {
  return (
    <span className="group/home-resource-action relative inline-flex">
      <ResourceLink href={href} className={`relative ${compact ? HOME_CTA_COMPACT_CLASS : HOME_CTA_CLASS} gap-1.5 ${className}`}>
        {children}
        <ArrowRight24Regular aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover/home-resource-action:translate-x-0.5" />
      </ResourceLink>
      <span role="tooltip" className="pointer-events-none absolute bottom-[calc(100%+10px)] right-0 z-20 w-max max-w-[13rem] rounded-lg border border-white/15 bg-slate-950/95 px-2.5 py-1.5 text-[11px] text-slate-100 opacity-0 shadow-[0_14px_28px_-16px_rgba(0,0,0,0.9)] transition-opacity duration-150 group-hover/home-resource-action:opacity-100 group-focus-within/home-resource-action:opacity-100">
        {tooltip}
      </span>
    </span>
  );
}

function EmptyState({ title, body }) {
  return (
    <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-5 py-8 text-sm text-slate-300">
      <div className="font-semibold text-white">{title}</div>
      <div className="mt-2 max-w-2xl text-slate-400">{body}</div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <div className="text-sm font-medium text-slate-200">{label}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
      <div className="mt-2">{children}</div>
    </label>
  );
}

function InlineHelpTip({ label, children }) {
  return (
    <span className="group relative inline-flex items-center">
      <button
        type="button"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] text-[11px] font-semibold text-slate-200 transition hover:border-sky-300/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
        aria-label={label}
      >
        ?
      </button>
      <span className="pointer-events-none absolute left-1/2 top-[calc(100%+10px)] z-20 hidden w-64 -translate-x-1/2 rounded-xl border border-white/15 bg-slate-950/95 px-3 py-2 text-left text-xs leading-5 text-slate-200 shadow-[0_18px_38px_-24px_rgba(0,0,0,0.9)] group-hover:block group-focus-within:block">
        {children}
      </span>
    </span>
  );
}

function TextInput(props) {
  return <input {...props} className={`w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400/40 focus:ring-2 focus:ring-sky-500/30 ${props.className || ""}`} />;
}

function TextArea(props) {
  return <textarea {...props} className={`w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400/40 focus:ring-2 focus:ring-sky-500/30 ${props.className || ""}`} />;
}

function Select(props) {
  return <select {...props} className={`w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400/40 focus:ring-2 focus:ring-sky-500/30 ${props.className || ""}`} />;
}

function CreateFlowSection({ step, title, subtitle, completed = false, onToggleComplete, showCompleteToggle = true, children }) {
  return (
    <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-5 ring-1 ring-white/10 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-300/35 bg-sky-500/15 text-sm font-semibold text-sky-100">{step}</div>
        <div className="flex-1 space-y-4">
          <button
            type="button"
            onClick={() => {
              if (completed && onToggleComplete) onToggleComplete(false);
            }}
            className="w-full text-left"
          >
            <div className="text-lg font-semibold text-white">{title}</div>
            <div className="mt-1 text-sm text-slate-400">{completed ? "Section complete. Click title to review or edit." : subtitle}</div>
          </button>

          {!completed ? children : null}

          {showCompleteToggle && onToggleComplete ? (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onToggleComplete(!completed)}
                className={[
                  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition",
                  completed
                    ? "border-emerald-300/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/22"
                    : "border-emerald-300/35 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/18",
                ].join(" ")}
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-emerald-200/60 bg-emerald-400/25 text-[11px] leading-none">âœ“</span>
                {completed ? "Completed" : "Mark section complete"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ResourceCard({ resource, onSubmitForReview, onArchive, actionLabel = "View details" }) {
  const accessLabel = resource.resourceType === "external" ? (resource.sourceName || "External source") : "Resource file";
  const detailHref = `/vault/${resource.id}`;

  return (
    <article className="h-[228px] overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] shadow-[0_18px_48px_-38px_rgba(0,0,0,0.85)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-[0_26px_70px_-42px_rgba(0,0,0,0.95)]">
      <div className="relative flex h-full flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={statusTone(resource.status)}>{resource.status}</Badge>
                <ResourceFormatChip format={resource.resourceFormat} />
              </div>
              {resource.category?.name ? <div className="mt-3 line-clamp-1 max-w-[14rem] text-[11px] uppercase tracking-[0.22em] text-slate-400">{resource.category.name}</div> : null}
              <ResourceLink href={detailHref} className="relative mt-3 block line-clamp-1 text-base font-semibold text-white transition hover:text-sky-100 sm:text-lg">
                {resource.title}
              </ResourceLink>
              <p className="mt-2 line-clamp-2 text-sm text-slate-400">{resource.summary || accessLabel}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 px-3 py-2 text-right">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">Included</div>
              <div className="mt-1 text-[11px] text-slate-400">{resource.openCount ?? resource.downloadCount ?? 0} opens</div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between gap-3">
          <div className="flex min-h-[24px] flex-wrap gap-2 text-[11px] text-slate-400">
            {(resource.tags || []).slice(0, 2).map((tag) => (
              <span key={tag.id} className="max-w-[132px] truncate rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                {tag.name}
              </span>
            ))}
          </div>
            <ResourceLink href={detailHref} className="relative rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-100">
            {actionLabel}
            </ResourceLink>
        </div>

          {(resource.status === "draft" || onArchive) ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              {resource.status === "draft" ? (
                <button
                  type="button"
                  onClick={() => onSubmitForReview(resource)}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.08]"
                >
                  Submit for review
                </button>
              ) : null}
              {onArchive ? (
                <button
                  type="button"
                  onClick={() => onArchive(resource)}
                  className="rounded-full border border-red-400/20 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-100 transition hover:bg-red-500/15"
                >
                  Archive
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
    </article>
  );
}

function LibraryGalleryCard({ resource }) {
  const detailHref = `/vault/${resource.id}`;
  const artwork = getResourceArtwork(resource);
  const accessLabel = resource.resourceType === "external" ? (resource.sourceName || "External source") : "Resource file";
  const updatedLabel = formatDate(resource.updatedAt || resource.createdAt);

  return (
    <article
      className={[
        "group relative flex flex-none snap-start overflow-hidden rounded-[30px] border border-white/10 shadow-[0_26px_70px_-42px_rgba(0,0,0,0.95)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20",
        "h-[372px] w-[286px] sm:h-[392px] sm:w-[320px] lg:w-[320px]",
      ].join(" ")}
      style={{ backgroundImage: artwork.heroBackground }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.16),transparent_38%),linear-gradient(180deg,rgba(15,23,42,0.02),rgba(15,23,42,0.86)_72%)]" />
      <div className="absolute left-5 top-5 flex items-center gap-2">
        <ResourceFormatChip format={resource.resourceFormat} className="bg-slate-950/25" />
        {resource.category?.name ? <span className="rounded-full border border-white/12 bg-slate-950/25 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-slate-100/90">{resource.category.name}</span> : null}
      </div>

      <ResourceOwnerBadge
        resource={resource}
        className="absolute right-5 top-5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-[18px] border border-white/15 text-base font-semibold text-slate-950 shadow-[0_18px_38px_-24px_rgba(0,0,0,0.85)]"
        style={{ backgroundImage: artwork.chipBackground }}
      />

      <div className="relative flex flex-1 flex-col justify-end p-4.5 sm:p-5 lg:p-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.24em] text-white/70">In your library</div>
            <div className="mt-2 line-clamp-2 text-[1.35rem] font-semibold leading-tight text-white sm:text-[1.8rem] lg:text-[1.95rem]">{resource.title}</div>
          </div>
          <div className="rounded-[20px] border border-white/12 bg-slate-950/30 px-3 py-2 text-right backdrop-blur-sm">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-100">Included</div>
            <div className="mt-1 text-[11px] text-slate-200/80">{resource.openCount ?? resource.downloadCount ?? 0} opens</div>
          </div>
        </div>

        <p className="line-clamp-2 sm:line-clamp-3 max-w-[30ch] text-[14px] leading-6 text-slate-100/88">{resource.summary || accessLabel}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] text-slate-100/80">
          {(resource.tags || []).slice(0, 3).map((tag) => (
            <span key={tag.id} className="max-w-[120px] truncate rounded-full border border-white/12 bg-slate-950/30 px-3 py-1 backdrop-blur-sm">
              {tag.name}
            </span>
          ))}
          {updatedLabel ? <span className="rounded-full border border-white/12 bg-slate-950/30 px-3 py-1 backdrop-blur-sm">Updated {updatedLabel}</span> : null}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="text-sm text-slate-100/78">{accessLabel}</div>
          <span className="group/open-resource relative inline-flex">
            <ResourceLink href={detailHref} className="relative inline-flex items-center gap-1.5 rounded-full border border-sky-200/50 bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 shadow-[0_12px_26px_-14px_rgba(56,189,248,0.95)] transition duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-sky-200 hover:shadow-[0_18px_32px_-14px_rgba(56,189,248,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950">
              Open resource
              <ArrowRight24Regular aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover/open-resource:translate-x-0.5" />
            </ResourceLink>
            <span role="tooltip" className="pointer-events-none absolute bottom-[calc(100%+10px)] right-0 z-20 w-max max-w-[13rem] rounded-lg border border-white/15 bg-slate-950/95 px-2.5 py-1.5 text-[11px] text-slate-100 opacity-0 shadow-[0_14px_28px_-16px_rgba(0,0,0,0.9)] transition-opacity duration-150 group-hover/open-resource:opacity-100 group-focus-within/open-resource:opacity-100">
              View the full resource
            </span>
          </span>
        </div>
      </div>
    </article>
  );
}

function VaultDiscoverHeader({ categories, filter, onFilterChange, onBecomeCreator, mobileNavOpen, onOpenNavigation }) {
  const searchRef = useRef(null);

  useEffect(() => {
    const focusSearch = () => searchRef.current?.focus();
    window.addEventListener("vault:search-toggle", focusSearch);
    return () => window.removeEventListener("vault:search-toggle", focusSearch);
  }, []);

  return (
    <header className="contents lg:sticky lg:top-[var(--site-header-height)] lg:z-20 lg:mb-5 lg:flex lg:min-h-[86px] lg:items-center lg:gap-5 lg:rounded-[24px] lg:border lg:border-white/10 lg:bg-slate-950/95 lg:px-5 lg:py-3 lg:shadow-lg lg:backdrop-blur-xl">
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 sm:gap-x-3 lg:contents">
        <button
          type="button"
          aria-label="Open vault navigation"
          aria-controls="vault-navigation"
          aria-expanded={mobileNavOpen}
          onClick={onOpenNavigation}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-100 lg:hidden"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div className="contents sm:block">
          <h1 className="text-lg font-semibold tracking-tight text-white min-[360px]:text-xl sm:text-2xl">The Vault</h1>
          <p className="col-span-full row-start-2 text-xs text-slate-300 sm:mt-0.5 sm:text-sm lg:text-xs xl:text-sm">
            Digital tools and resources for mining teams.
          </p>
        </div>
        <Link
          href="/consultants/new?profileType=creator"
          onClick={onBecomeCreator}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/15 px-2.5 text-xs font-semibold text-white transition hover:bg-emerald-400/25 sm:h-11 sm:gap-1.5 sm:px-4 sm:text-sm lg:order-last"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M10 4v12M4 10h12" />
          </svg>
          Become a Creator
        </Link>
      </div>

      <div role="search" aria-label="Vault" className="sticky top-[var(--site-header-height)] z-20 -mx-4 mb-4 flex min-w-0 items-center gap-2 border-b border-white/10 bg-slate-950/95 px-4 py-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:m-0 lg:flex-1 lg:rounded-full lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="relative min-w-0 flex-1">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-300 min-[375px]:block sm:left-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={searchRef}
            type="search"
            aria-label="Search resources"
            value={filter.search}
            onChange={(event) => onFilterChange({ ...filter, search: event.target.value })}
            placeholder="Search resources"
            className="h-11 w-full rounded-full border border-white/15 bg-white/5 pl-3 pr-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-400/30 max-[400px]:placeholder:text-[13px] min-[375px]:pl-9 sm:pl-11 sm:pr-4"
          />
        </div>
        <div className="relative w-36 shrink-0 sm:w-44">
          <select
            aria-label="Filter by category"
            value={filter.categoryId}
            onChange={(event) => onFilterChange({ ...filter, categoryId: event.target.value })}
            className="h-11 w-full cursor-pointer appearance-none truncate rounded-full border border-white/15 bg-white/5 pl-3 pr-7 text-sm text-slate-100 focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-400/30 sm:pl-4 sm:pr-9"
          >
            <option className="bg-slate-950" value="">All categories</option>
            {categories.map((category) => (
              <option className="bg-slate-950" key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
          <svg viewBox="0 0 20 20" aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300 sm:right-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5.5 7.5 4.5 5 4.5-5" />
          </svg>
        </div>
      </div>
    </header>
  );
}

function ScrollShelf({ title, subtitle, metaLabel, children }) {
  const railRef = useRef(null);

  function scrollRail(direction) {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: Math.max(rail.clientWidth * 0.82, 320) * direction, behavior: "smooth" });
  }

  return (
    <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.035))] shadow-[0_30px_80px_-44px_rgba(0,0,0,0.75)] ring-1 ring-white/10">
      <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{title}</h2>
          {subtitle ? <div className="mt-1 text-sm text-slate-300">{subtitle}</div> : null}
        </div>
        <div className={metaLabel ? "flex items-center gap-3" : "hidden md:flex"}>
          {metaLabel ? <div className="text-sm font-medium text-sky-300">{metaLabel}</div> : null}
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scrollRail(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
              aria-label={`Scroll ${title} left`}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12.5 4.5-5 5 5 5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollRail(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
              aria-label={`Scroll ${title} right`}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m7.5 4.5 5 5-5 5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-10 bg-gradient-to-r from-slate-950/50 to-transparent sm:block" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-10 bg-gradient-to-l from-slate-950/50 to-transparent sm:block" />
        <div ref={railRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-5 scroll-pl-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-4 sm:scroll-pl-4">
          {children}
        </div>
      </div>
    </section>
  );
}

function MarketplaceShelfCard({ resource, inGrid = false }) {
  const detailHref = `/vault/${resource.id}`;
  const artwork = getResourceArtwork(resource);
  const cardVariant = getResourceCardVariant(resource.resourceFormat);
  const accessLabel = resource.resourceType === "external" ? (resource.sourceName || "External source") : "Resource file";
  const shellClassName = inGrid
    ? "h-[304px] w-full min-w-0 sm:h-[320px]"
    : "h-[304px] w-[286px] sm:h-[320px] sm:w-[320px]";
  const titleClassName = "relative block line-clamp-2 text-[1.12rem] font-semibold leading-tight text-white transition hover:text-sky-100 sm:text-[1.3rem]";

  return (
    <article className={["group relative flex flex-none snap-start overflow-hidden rounded-[26px] border border-white/10 shadow-[0_24px_62px_-38px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20", shellClassName].join(" ")} style={{ backgroundImage: artwork.cardBackground }}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_34%),linear-gradient(180deg,rgba(15,23,42,0.06),rgba(15,23,42,0.84)_76%)]" />
      <div className={["pointer-events-none absolute", cardVariant.orbClass].join(" ")} />
      <div className={["pointer-events-none absolute", cardVariant.blockClass].join(" ")} />
      <ResourceOwnerBadge
        resource={resource}
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center overflow-hidden rounded-[14px] border border-white/18 text-sm font-semibold text-slate-950 shadow-[0_14px_30px_-18px_rgba(255,255,255,0.8)]"
        style={{ backgroundImage: artwork.chipBackground }}
      />
      <div className="relative flex h-full flex-col justify-between p-4">
        <div>
          <div className={cardVariant.homeTitleRowClass}>
            <ResourceLink href={detailHref} className={titleClassName}>
              {resource.title}
            </ResourceLink>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
            <ResourceFormatChip format={resource.resourceFormat} className="bg-slate-950/25" />
            <div className="max-w-full truncate text-[10px] uppercase tracking-[0.22em] text-slate-200/78 sm:text-[11px] sm:tracking-[0.26em]">{inGrid ? resource.category?.name : "Vault pick"}</div>
          </div>
          <p className={cardVariant.homeSummaryClass}>{resource.summary || accessLabel}</p>
        </div>

        <div>
          <div className="flex items-center justify-end gap-2.5 sm:gap-3">
            <HomeResourceAction href={detailHref} tooltip="View the full resource">
              View resource
            </HomeResourceAction>
          </div>
        </div>
      </div>
    </article>
  );
}

function DiscoverResults({ resources, onClear }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-lg font-semibold text-white sm:text-xl">
          {resources.length === 0 ? "No matches" : `${resources.length} ${resources.length === 1 ? "resource" : "resources"}`}
        </h2>
        <button type="button" onClick={onClear} className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10">
          Clear filters
        </button>
      </div>
      {resources.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-4">
          {resources.map((resource) => (
            <MarketplaceShelfCard key={resource.id} resource={resource} inGrid />
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-300">Try a different search or select another category.</p>
      )}
    </section>
  );
}

function HomeCardSkeleton({ className = "" }) {
  return (
    <div className={`relative flex flex-none snap-start overflow-hidden rounded-[26px] border border-white/10 bg-slate-950/45 p-4 ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[resource-shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />
      <div className="relative flex h-full w-full flex-col justify-between animate-pulse">
        <div className="space-y-4">
          <div className="h-7 w-12 rounded-full bg-white/[0.1]" />
          <div className="space-y-2">
            <div className="h-6 w-4/5 rounded-md bg-white/[0.12]" />
            <div className="h-6 w-3/5 rounded-md bg-white/[0.08]" />
          </div>
          <div className="space-y-2 pt-2">
            <div className="h-3 w-full rounded bg-white/[0.08]" />
            <div className="h-3 w-3/4 rounded bg-white/[0.06]" />
          </div>
        </div>
        <div className="ml-auto h-9 w-28 rounded-full bg-white/[0.1]" />
      </div>
    </div>
  );
}

function HomeShelfLoading({ count = 3 }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <HomeCardSkeleton
          key={index}
          className="h-[304px] w-[286px] sm:h-[320px] sm:w-[320px] lg:w-[320px]"
        />
      ))}
    </>
  );
}

function HomeHeroLoading() {
  return <HomeCardSkeleton className="h-[336px] w-full rounded-[24px] p-6" />;
}

function CategoryShelfCard({ category, onSelect }) {
  const hue = hashString(category.name || "category");
  const accentHue = (hue + 36) % 360;
  const background = `radial-gradient(circle at 22% 20%, hsla(${accentHue}, 92%, 74%, 0.3), transparent 28%), linear-gradient(145deg, hsla(${hue}, 52%, 24%, 0.94), rgba(15,23,42,0.92))`;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative flex h-[176px] w-[286px] flex-none snap-start overflow-hidden rounded-[24px] border border-white/10 text-left shadow-[0_24px_60px_-40px_rgba(0,0,0,0.85)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:h-[188px] sm:w-[320px] lg:w-[320px]"
      style={{ backgroundImage: background }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.02))]" />
      <div className="pointer-events-none absolute -right-8 top-4 h-20 w-20 rounded-full border border-white/12 bg-white/10 backdrop-blur-md" />
      <div className="pointer-events-none absolute bottom-[-12%] right-[18%] h-16 w-16 rotate-12 rounded-[18px] border border-white/12 bg-slate-950/16" />
      <div className="relative flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-slate-200/80 sm:text-[11px] sm:tracking-[0.24em]">Category</div>
          <div className="mt-2.5 line-clamp-2 max-w-[11rem] text-[1.1rem] font-semibold leading-tight text-white sm:mt-3 sm:max-w-[12rem] sm:text-[1.35rem]">{category.name}</div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-xl font-semibold text-white sm:text-2xl">{category.count}</div>
            <div className="mt-1 text-[11px] text-slate-200/76 sm:text-xs">approved resources</div>
          </div>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white transition group-hover:bg-white/14 sm:px-3 sm:text-[11px] sm:tracking-[0.18em]">
            Open
          </span>
        </div>
      </div>
    </button>
  );
}

function ActiveRequestShelfCard({ request }) {
  const statusLabel = request.status === "claimed" ? "Claimed" : "Open";
  const postedLabel = formatDate(request.createdAt);

  return (
    <article className="group relative flex h-[188px] w-[286px] flex-none snap-start overflow-hidden rounded-[24px] border border-white/10 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.85)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:w-[320px] lg:w-[320px]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.2),transparent_34%),linear-gradient(160deg,rgba(15,23,42,0.9),rgba(30,41,59,0.95))]" />
      <div className="pointer-events-none absolute -right-8 top-4 h-20 w-20 rounded-full border border-white/12 bg-white/10 backdrop-blur-md" />
      <div className="pointer-events-none absolute bottom-[-12%] right-[18%] h-16 w-16 rotate-12 rounded-[18px] border border-white/12 bg-slate-950/16" />
      <div className="relative flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(request.status)}>{statusLabel}</Badge>
            <span className="rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-200">Resource request</span>
          </div>
          <div className="mt-3 line-clamp-2 max-w-[14rem] text-[1.12rem] font-semibold leading-tight text-white sm:max-w-[15.5rem] sm:text-[1.3rem]">{request.title || "Untitled request"}</div>
          <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-slate-300">{request.specifications || "Open this request to review the requested deliverables."}</p>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="text-[11px] text-slate-300/85">{postedLabel ? `Posted ${postedLabel}` : "Recently posted"}</div>
          <Link href="/vault?tab=requests" className="rounded-full border border-white/15 bg-white px-3.5 py-2 text-[11px] font-semibold text-slate-950 transition hover:bg-slate-100">
            View request
          </Link>
        </div>
      </div>
    </article>
  );
}

function PromoRailCard({ resource, variant = "compact" }) {
  const detailHref = `/vault/${resource.id}`;
  const artwork = getResourceArtwork(resource);
  const cardVariant = getResourceCardVariant(resource.resourceFormat);

  return (
    <article className="group relative flex flex-none snap-start overflow-hidden rounded-[24px] border border-white/10 shadow-[0_20px_56px_-34px_rgba(0,0,0,0.82)] ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:border-white/20 w-full" style={{ backgroundImage: variant === "spotlight" ? artwork.spotlightBackground : artwork.cardBackground }}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_34%),linear-gradient(180deg,rgba(15,23,42,0.08),rgba(15,23,42,0.82)_76%)]" />
      <div className={["pointer-events-none absolute", cardVariant.orbClass].join(" ")} />
      <div className={["pointer-events-none absolute", cardVariant.blockClass].join(" ")} />
      <ResourceOwnerBadge
        resource={resource}
        className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center overflow-hidden rounded-[13px] border border-white/18 text-sm font-semibold text-slate-950 shadow-[0_14px_30px_-18px_rgba(255,255,255,0.75)]"
        style={{ backgroundImage: artwork.chipBackground }}
      />
      <div className="relative flex flex-1 flex-col justify-between p-4">
        <div>
          <div className={cardVariant.railTitleRowClass}>
            <ResourceLink href={detailHref} className="relative block line-clamp-2 text-[1.18rem] font-semibold leading-tight text-white transition hover:text-sky-100">
              {resource.title}
            </ResourceLink>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ResourceFormatChip format={resource.resourceFormat} className="bg-slate-950/28" />
            <div className="text-[11px] uppercase tracking-[0.24em] text-slate-100/78">{variant === "spotlight" ? "Spotlight" : (resource.category?.name || "Resource")}</div>
          </div>
          <p className={cardVariant.railSummaryClass}>
            {resource.summary || "Open the resource to review the pack or linked source details."}
          </p>
        </div>
        <div className="flex items-end justify-end gap-3">
          <HomeResourceAction href={detailHref} compact tooltip="Open the full resource">
            Open
          </HomeResourceAction>
        </div>
      </div>
    </article>
  );
}

function PromoRail({ spotlightResource, supportingResources }) {
  const railRef = useRef(null);
  const items = [spotlightResource, ...supportingResources].filter(Boolean);

  function scrollRail(direction) {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: Math.max(rail.clientWidth * 0.9, 240) * direction, behavior: "smooth" });
  }

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] ring-1 ring-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <h2 className="text-base font-semibold text-white">More to explore</h2>
        <div className={items.length > 1 ? "flex items-center gap-2" : "hidden"}>
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
            aria-label="Previous resource"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="m12.5 4.5-5 5 5 5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
            aria-label="Next resource"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="m7.5 4.5 5 5-5 5" />
            </svg>
          </button>
        </div>
      </div>
      <div className="relative min-h-[260px] flex-1">
        <div ref={railRef} className="absolute inset-0 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((resource, index) => (
            <PromoRailCard key={resource.id} resource={resource} variant={index === 0 ? "spotlight" : "compact"} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CreatedResourceCard({ resource, onEdit, onSubmitForReview, onArchive }) {
  const artwork = getResourceArtwork(resource);

  return (
    <article className="flex h-[430px] flex-col overflow-hidden rounded-[26px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] shadow-[0_24px_60px_-40px_rgba(0,0,0,0.88)] ring-1 ring-white/10">
      <div className="relative h-32 border-b border-white/10" style={{ backgroundImage: artwork.heroBackground }}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.14),rgba(255,255,255,0.02))]" />
        <div className="relative flex h-full items-start justify-between p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(resource.status)}>{resource.status}</Badge>
            <ResourceFormatChip format={resource.resourceFormat} className="bg-slate-950/25" />
          </div>
          <ResourceOwnerBadge
            resource={resource}
            className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-[14px] border border-white/20 text-sm font-semibold text-slate-950 shadow-[0_14px_28px_-16px_rgba(255,255,255,0.75)]"
            style={{ backgroundImage: artwork.chipBackground }}
          />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4.5">
        <div>
          <div className="line-clamp-1 max-w-[16rem] text-[11px] uppercase tracking-[0.22em] text-slate-400">{resource.category?.name || "Uncategorised"}</div>
          <div className="mt-2 line-clamp-2 text-lg font-semibold text-white">{resource.title}</div>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-300">{resource.summary || resource.description || "Add a summary to improve how this resource appears in the storefront."}</p>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onEdit(resource);
            }}
            className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.14] sm:hidden"
          >
            Open full editor
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">Updated {formatDate(resource.updatedAt) || "Recently"}</span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">{resource.openCount ?? resource.downloadCount ?? 0} opens</span>
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onEdit(resource);
            }}
            className="hidden rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 sm:inline-flex"
          >
            Edit resource
          </button>
          {resource.status === "draft" ? (
            <button type="button" onClick={() => onSubmitForReview(resource)} className="rounded-full border border-sky-300/25 bg-sky-500/10 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-500/15">
              Submit for review
            </button>
          ) : null}
          <button type="button" onClick={() => onArchive(resource)} className="rounded-full border border-red-300/25 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-500/15">
            Archive
          </button>
        </div>
      </div>
    </article>
  );
}

function MobileHeroCard({ resource }) {
  const artwork = getResourceArtwork(resource);
  const cardVariant = getResourceCardVariant(resource.resourceFormat);
  const detailHref = `/vault/${resource.id}`;

  return (
    <article className="relative h-[252px] overflow-hidden rounded-[24px] border border-white/10 shadow-[0_22px_56px_-36px_rgba(0,0,0,0.9)] ring-1 ring-white/10" style={{ backgroundImage: artwork.heroBackground }}>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.08),rgba(15,23,42,0.74)_68%)]" />
      <div className={["pointer-events-none absolute", cardVariant.orbClass].join(" ")} />
      <div className={["pointer-events-none absolute", cardVariant.blockClass].join(" ")} />
      <div className="relative h-full p-4.5">
        <ResourceOwnerBadge
          resource={resource}
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center overflow-hidden rounded-[14px] border border-white/18 text-sm font-semibold text-slate-950 shadow-[0_14px_30px_-18px_rgba(255,255,255,0.8)]"
          style={{ backgroundImage: artwork.chipBackground }}
        />
        <div className="flex h-full flex-col justify-end">
          <h2 className={cardVariant.mobileHeroTitleClass}>
            <ResourceLink href={detailHref} className="relative block">{resource.title}</ResourceLink>
          </h2>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <ResourceFormatChip format={resource.resourceFormat} className="bg-slate-950/28" />
          </div>
          <p className={cardVariant.mobileHeroSummaryClass}>{resource.summary || resource.description || "Open the resource to review the full pack details."}</p>
          <div className="mt-3.5 flex items-end justify-end gap-3">
            <HomeResourceAction href={detailHref} compact tooltip="Open the full resource">
              Open
            </HomeResourceAction>
          </div>
        </div>
      </div>
    </article>
  );
}

function GalleryShelf({ title, subtitle, items, emptyTitle, emptyBody }) {
  const railRef = useRef(null);

  function scrollRail(direction) {
    const rail = railRef.current;
    if (!rail) return;
    const amount = Math.max(rail.clientWidth * 0.82, 280) * direction;
    rail.scrollBy({ left: amount, behavior: "smooth" });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-base font-semibold text-white">{title}</div>
          {subtitle ? <div className="mt-1 text-sm text-slate-400">{subtitle}</div> : null}
        </div>
        {items.length ? (
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scrollRail(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
              aria-label={`Scroll ${title} left`}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12.5 4.5-5 5 5 5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollRail(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-200 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
              aria-label={`Scroll ${title} right`}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="m7.5 4.5 5 5-5 5" />
              </svg>
            </button>
          </div>
        ) : null}
      </div>

      {items.length ? (
        <div className="relative -mx-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-10 bg-gradient-to-r from-slate-950/50 to-transparent sm:block" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-10 bg-gradient-to-l from-slate-950/50 to-transparent sm:block" />
          <div ref={railRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((resource, index) => (
              <LibraryGalleryCard key={resource.id} resource={resource} />
            ))}
          </div>
        </div>
      ) : (
        <EmptyState title={emptyTitle} body={emptyBody} />
      )}
    </section>
  );
}

export default function MarketplacePageClient({ initialTab = "discover" }) {
  const { session, loading: authLoading, authError } = useAuth();
  const signedIn = Boolean(session);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isAdmin, setIsAdmin] = useState(false);
  const [canCreateResources, setCanCreateResources] = useState(false);
  const [createResourceRequirementMessage, setCreateResourceRequirementMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => normalizePrimaryTab(initialTab));
  const [busyAction, startBusyAction] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [authPromptResourceHref, setAuthPromptResourceHref] = useState("");
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const authPromptCloseTimeoutRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [resources, setResources] = useState([]);
  const [homeBannerResourceId, setHomeBannerResourceId] = useState("");
  const [myResources, setMyResources] = useState([]);
  const [library, setLibrary] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestResponsesByRequestId, setRequestResponsesByRequestId] = useState({});
  const [requestResponseDrafts, setRequestResponseDrafts] = useState({});
  const [accountPaging, setAccountPaging] = useState({
    library: { limit: 0, hasMore: false },
    created: { limit: 0, hasMore: false },
    tags: { limit: 0, hasMore: false },
  });

  const [resourceForm, setResourceForm] = useState(DEFAULT_RESOURCE_FORM);
  const [requestForm, setRequestForm] = useState(DEFAULT_REQUEST_FORM);
  const [resourceFile, setResourceFile] = useState(null);
  const [resourcePreviewImages, setResourcePreviewImages] = useState([]);
  const [discoverFilter, setDiscoverFilter] = useState(DEFAULT_DISCOVER_FILTER);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileHeroIndex, setMobileHeroIndex] = useState(0);
  const [createSectionCompletion, setCreateSectionCompletion] = useState({
    details: false,
    classify: false,
    source: false,
  });
  const [accountArea, setAccountArea] = useState("library");
  const mobileHeroTouchStartXRef = useRef(null);
  const mobileHeroTouchDeltaXRef = useRef(0);
  const [loadedTabs, setLoadedTabs] = useState({
    discover: false,
    submit: false,
    requests: false,
    account: false,
  });
  const currentUserId = session?.user?.id || "";
  const isDiscoverInitialLoading = activeTab === "discover" && loading && !loadedTabs.discover;

  const loadRequestResponses = useCallback(async (requestRows) => {
    if (!Array.isArray(requestRows) || !requestRows.length) {
      setRequestResponsesByRequestId({});
      return;
    }

    const responseEntries = await Promise.all(requestRows.map(async (request) => {
      try {
        const responseBody = await apiGet(`/api/resources/requests/${request.id}/responses`);
        return [request.id, responseBody.responses || []];
      } catch {
        return [request.id, []];
      }
    }));

    setRequestResponsesByRequestId(Object.fromEntries(responseEntries));
  }, []);

  const loadPublicData = useCallback(async (isCurrent = () => true) => {
    setLoading(true);
    setError("");
    try {
      const [categoriesRes, resourcesRes] = await Promise.all([
        apiGet("/api/resources/categories"),
        apiGet(`/api/resources?view=discover&limit=${DISCOVER_INITIAL_FETCH_LIMIT}`),
      ]);

      if (!isCurrent()) return;
      const initialResources = resourcesRes.resources || [];
      setIsAdmin(Boolean(resourcesRes.isAdmin));
      setCategories(categoriesRes.categories || []);
      setResources(initialResources);
      setHomeBannerResourceId(resourcesRes.homeBannerResourceId || "");
      setCanCreateResources(Boolean(resourcesRes.canCreateResources));
      setCreateResourceRequirementMessage(resourcesRes.createResourceRequirementMessage || "");

      setLoadedTabs((prev) => ({ ...prev, discover: true }));
    } catch (nextError) {
      if (isCurrent()) setError(nextError.message || "Unable to load vault data.");
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

  // The optional requests shelf is signed-in only and must not hold up the cards
  // or overwrite the full Requests tab after navigation.
  useEffect(() => {
    if (authLoading || !currentUserId || activeTab !== "discover" || loadedTabs.requests) return;
    let active = true;
    apiGet("/api/resources/requests?limit=40")
      .then((body) => { if (active) setRequests(body.requests || []); })
      .catch(() => { if (active) setRequests([]); });
    return () => { active = false; };
  }, [activeTab, authLoading, currentUserId, loadedTabs.requests]);

  const loadTabData = useCallback(async (tabKey, currentSession, { force = false } = {}) => {
    if (!currentSession || tabKey === "discover") return;
    if (!force && loadedTabs[tabKey]) return;

    setLoading(true);
    setError("");

    try {
      if (tabKey === "submit") {
        const [categoriesRes, permissionsRes] = await Promise.all([
          apiGet("/api/resources/categories"),
          apiGet("/api/resources?view=card&limit=1"),
        ]);

        setCategories(categoriesRes.categories || []);
        setCanCreateResources(Boolean(permissionsRes.canCreateResources));
        setCreateResourceRequirementMessage(permissionsRes.createResourceRequirementMessage || "");
      }

      if (tabKey === "requests") {
        const [requestsRes, mineRes] = await Promise.all([
          apiGet("/api/resources/requests"),
          apiGet("/api/resources?mine=1"),
        ]);

        const requestRows = requestsRes.requests || [];
        setRequests(requestRows);
        setMyResources(mineRes.resources || []);
        await loadRequestResponses(requestRows);
      }

      if (tabKey === "account") {
        const accountRes = await apiGet("/api/resources/account?libraryLimit=48&createdLimit=36&includeCommerce=0&includeTags=0&includeAssets=0");
        setLibrary(accountRes.library || []);
        setMyResources(accountRes.myResources || []);
        setAccountPaging(accountRes.paging || {
          library: { limit: 0, hasMore: false },
          created: { limit: 0, hasMore: false },
          tags: { limit: 0, hasMore: false },
        });
      }

      setLoadedTabs((prev) => ({ ...prev, [tabKey]: true }));
    } catch (nextError) {
      setError(nextError.message || "Unable to load vault data.");
    } finally {
      setLoading(false);
    }
  }, [loadRequestResponses, loadedTabs]);

  useEffect(() => {
    const nextInitialTab = normalizePrimaryTab(initialTab);

    // Signed-out users are constrained to Discover to avoid route/tab state loops.
    if (!signedIn && nextInitialTab !== "discover") {
      return;
    }

    setActiveTab((current) => (current === nextInitialTab ? current : nextInitialTab));
  }, [initialTab, signedIn]);

  useEffect(() => {
    let mounted = true;

    function clearPrivateMarketplaceState() {
      setIsAdmin(false);
      setCanCreateResources(false);
      setCreateResourceRequirementMessage("");
      setMyResources([]);
      setLibrary([]);
      setRequests([]);
      setRequestResponsesByRequestId({});
      setRequestResponseDrafts({});
      setAccountPaging({
        library: { limit: 0, hasMore: false },
        created: { limit: 0, hasMore: false },
        tags: { limit: 0, hasMore: false },
      });
      setLoadedTabs({
        discover: false,
        submit: false,
        requests: false,
        account: false,
      });
    }

    async function syncMarketplace() {
      if (authLoading) return;
      const nextInitialTab = normalizePrimaryTab(initialTab);

      if (!currentUserId) clearPrivateMarketplaceState();
      if (!currentUserId || nextInitialTab === "discover") {
        await loadPublicData(() => mounted);
        return;
      }

      try {
        await apiGet("/api/resources/review?status=pending&limit=1&view=card");
        if (mounted) setIsAdmin(true);
      } catch {
        if (mounted) setIsAdmin(false);
      }
    }

    syncMarketplace();

    return () => {
      mounted = false;
    };
  }, [authLoading, currentUserId, initialTab, loadPublicData]);

  useEffect(() => {
    if (authLoading || !session || activeTab === "discover") return;

    void loadTabData(activeTab, session);
  }, [activeTab, authLoading, loadTabData, session]);

  useEffect(() => {
    if (!signedIn && activeTab !== "discover") {
      setActiveTab("discover");
    }
  }, [activeTab, signedIn]);

  useEffect(() => {
    if (pathname !== "/vault") return;

    const requestedTab = String(searchParams.get("tab") || "").toLowerCase();
    if (!requestedTab) return;

    if (requestedTab === "admin") {
      if (isAdmin) {
        router.push("/vault/admin");
      }
      return;
    }

    const allowedTabs = new Set(["discover", "submit", "requests", "account"]);
    if (!allowedTabs.has(requestedTab)) return;

    if (!signedIn && requestedTab !== "discover") {
      if (activeTab !== "discover") {
        setActiveTab("discover");
      }
      return;
    }

    if (activeTab !== requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [activeTab, isAdmin, pathname, router, searchParams, signedIn]);

  useEffect(() => {
    if (!signedIn && activeTab !== "discover") {
      setMobileNavOpen(false);
    }
  }, [activeTab, signedIn]);

  const matchingResources = useMemo(() => {
    const searchTerm = discoverFilter.search.trim().toLowerCase();
    if (!searchTerm && !discoverFilter.categoryId) return null;

    return resources.filter((resource) => {
      if (searchTerm) {
        const searchSource = [
          resource.title,
          resource.summary,
          resource.description,
          resource.category?.name,
          ...(resource.tags || []).map((tag) => tag.name),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchSource.includes(searchTerm)) return false;
      }
      if (discoverFilter.categoryId && resource.categoryId !== discoverFilter.categoryId) return false;
      return true;
    });
  }, [discoverFilter, resources]);

  const featuredResources = useMemo(() => {
    const configuredResources = resources.filter((resource) => resource.isFeatured);
    return configuredResources.length ? configuredResources.slice(0, 3) : resources.slice(0, 3);
  }, [resources]);

  const trendingResources = useMemo(() => {
    return [...resources]
      .sort((left, right) => (Number(right.openCount ?? right.downloadCount ?? 0) - Number(left.openCount ?? left.downloadCount ?? 0)) || right.updatedAt?.localeCompare?.(left.updatedAt || "") || 0)
      .slice(0, 4);
  }, [resources]);

  const heroResource = useMemo(() => (
    resources.find((resource) => resource.id === homeBannerResourceId)
    || featuredResources[0]
    || resources[0]
    || null
  ), [resources, featuredResources, homeBannerResourceId]);

  const spotlightResource = useMemo(() => {
    const spotlightPool = [...featuredResources.slice(1), ...trendingResources, ...resources];
    return spotlightPool.find((resource) => resource.id !== heroResource?.id) || null;
  }, [resources, featuredResources, heroResource?.id, trendingResources]);

  const homeShelfResources = useMemo(() => {
    const blockedIds = new Set([heroResource?.id, spotlightResource?.id].filter(Boolean));
    return resources.filter((resource) => !blockedIds.has(resource.id)).slice(0, 8);
  }, [resources, heroResource?.id, spotlightResource?.id]);
  const supportingResources = useMemo(() => homeShelfResources.slice(0, 2), [homeShelfResources]);

  const mobileHeroResources = useMemo(() => {
    const picks = [heroResource, ...featuredResources, spotlightResource, ...homeShelfResources];
    const unique = new Map(picks.filter(Boolean).map((resource) => [resource.id, resource]));
    return [...unique.values()].slice(0, 5);
  }, [heroResource, featuredResources, spotlightResource, homeShelfResources]);

  const mobileHeroResource = useMemo(() => {
    if (!mobileHeroResources.length) return heroResource;
    return mobileHeroResources[mobileHeroIndex] || mobileHeroResources[0];
  }, [heroResource, mobileHeroIndex, mobileHeroResources]);
  const heroArtwork = useMemo(() => (heroResource ? getResourceArtwork(heroResource) : null), [heroResource]);
  const heroCardVariant = useMemo(() => getResourceCardVariant(heroResource?.resourceFormat), [heroResource?.resourceFormat]);
  const libraryShelves = useMemo(() => {
    const sorted = [...library].sort(
      (left, right) =>
        new Date(right.updatedAt || right.createdAt || 0).getTime() - new Date(left.updatedAt || left.createdAt || 0).getTime()
    );

    return {
      recentlyAdded: sorted,
      teamResources: sorted.filter((resource) => !resource.ownedByUser),
    };
  }, [library]);

  useEffect(() => {
    if (!mobileHeroResources.length) {
      setMobileHeroIndex(0);
      return;
    }

    setMobileHeroIndex((currentIndex) => (currentIndex >= mobileHeroResources.length ? 0 : currentIndex));
  }, [mobileHeroResources]);

  const handleMobileHeroTouchStart = useCallback((event) => {
    if (activeTab !== "discover" || mobileHeroResources.length < 2) return;
    mobileHeroTouchStartXRef.current = event.changedTouches?.[0]?.clientX ?? null;
    mobileHeroTouchDeltaXRef.current = 0;
  }, [activeTab, mobileHeroResources.length]);

  const handleMobileHeroTouchMove = useCallback((event) => {
    if (mobileHeroTouchStartXRef.current == null) return;
    const currentX = event.changedTouches?.[0]?.clientX;
    if (typeof currentX !== "number") return;
    mobileHeroTouchDeltaXRef.current = currentX - mobileHeroTouchStartXRef.current;
  }, []);

  const handleMobileHeroTouchEnd = useCallback(() => {
    if (activeTab !== "discover" || mobileHeroResources.length < 2) {
      mobileHeroTouchStartXRef.current = null;
      mobileHeroTouchDeltaXRef.current = 0;
      return;
    }

    const SWIPE_THRESHOLD = 40;
    const deltaX = mobileHeroTouchDeltaXRef.current;

    if (deltaX <= -SWIPE_THRESHOLD) {
      setMobileHeroIndex((currentIndex) => (currentIndex + 1) % mobileHeroResources.length);
    } else if (deltaX >= SWIPE_THRESHOLD) {
      setMobileHeroIndex((currentIndex) => (currentIndex - 1 + mobileHeroResources.length) % mobileHeroResources.length);
    }

    mobileHeroTouchStartXRef.current = null;
    mobileHeroTouchDeltaXRef.current = 0;
  }, [activeTab, mobileHeroResources.length]);

  const tabs = useMemo(() => {
    if (!signedIn) {
      return [
        { key: "discover", label: "Home", hint: "Browse approved hosted packs and external sources.", icon: "discover", group: "primary", href: "/vault" },
        { key: "all-resources", label: "All Resources", hint: "Browse the full vault resource index.", icon: "orders", group: "primary", href: "/vault/resources" },
        { key: "creators", label: "Creators", hint: "Meet the creators behind Vault resources.", icon: "creators", group: "primary", href: "/vault/creators" },
      ];
    }

    const baseTabs = [
      { key: "discover", label: "Home", hint: "Browse approved hosted packs and external sources.", icon: "discover", group: "primary", href: "/vault" },
      { key: "all-resources", label: "All Resources", hint: "Browse the full vault resource index.", icon: "orders", group: "primary", href: "/vault/resources" },
      { key: "creators", label: "Creators", hint: "Meet the creators behind Vault resources.", icon: "creators", group: "primary", href: "/vault/creators" },
      { key: "submit", label: "Create", hint: "Create hosted or external listings and send them for review.", icon: "submit", group: "primary", href: "/vault/submit" },
      { key: "requests", label: "Requests", hint: "Track industry requests and completion workflows.", icon: "requests", group: "primary", href: "/vault/requests" },
      { key: "account", label: "My Vault", hint: "Manage your library and created vault resources.", icon: "library", group: "secondary", href: "/vault/account" },
    ];
    if (isAdmin) {
      baseTabs.push({ key: "admin", label: "Admin", hint: "Review submissions and manage vault administration.", icon: "review", group: "secondary", href: "/vault/admin" });
    }
    return baseTabs;
  }, [isAdmin, signedIn]);

  const primaryTabs = useMemo(() => tabs.filter((tab) => tab.group === "primary"), [tabs]);
  const secondaryTabs = useMemo(() => tabs.filter((tab) => tab.group === "secondary"), [tabs]);
  const accountAreas = useMemo(() => ([
    { key: "library", label: "Library", meta: `${library.length} items` },
    { key: "created", label: "Created", meta: `${myResources.length} resources` },
  ]), [library.length, myResources.length]);

  const activeHomeRequests = useMemo(() => {
    return requests
      .filter((request) => request.status === "open" || request.status === "claimed")
      .slice(0, 12);
  }, [requests]);

  function invalidateTabs(tabKeys) {
    setLoadedTabs((prev) => {
      const next = { ...prev };
      tabKeys.forEach((key) => {
        next[key] = false;
      });
      return next;
    });
  }

  async function refreshMarketplace(tabKey = activeTab, { refreshDiscover = true } = {}) {
    if (refreshDiscover) {
      await loadPublicData();
    }

    if (session && tabKey !== "discover") {
      await loadTabData(tabKey, session, { force: true });
    }
  }

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  function updateDiscoverFilter(nextFilter) {
    setDiscoverFilter(nextFilter);
    // A search from the sticky bar should start at the first match.
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  }

  function handleBecomeCreatorClick(event) {
    if (signedIn) return;
    event.preventDefault();
    resetMessages();
    setError("You need to be logged in to become a creator. Create your account to continue.");
    router.push(`/signup?redirect=${encodeURIComponent("/consultants/new?profileType=creator")}`);
  }

  function closeAuthPrompt() {
    setAuthPromptVisible(false);
    if (authPromptCloseTimeoutRef.current != null) {
      window.clearTimeout(authPromptCloseTimeoutRef.current);
    }
    authPromptCloseTimeoutRef.current = window.setTimeout(() => {
      setAuthPromptResourceHref("");
      authPromptCloseTimeoutRef.current = null;
    }, 200);
  }

  useEffect(() => {
    if (!authPromptResourceHref) {
      setAuthPromptVisible(false);
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      setAuthPromptVisible(true);
    });

    function handleEscape(event) {
      if (event.key === "Escape") {
        closeAuthPrompt();
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [authPromptResourceHref]);

  useEffect(() => {
    return () => {
      if (authPromptCloseTimeoutRef.current != null) {
        window.clearTimeout(authPromptCloseTimeoutRef.current);
      }
    };
  }, []);

  function handleTabSelect(tab) {
    if (tab?.href) {
      setMobileNavOpen(false);
      router.push(tab.href);
      return;
    }

    setMobileNavOpen(false);
    setActiveTab(tab.key);
  }

  function beginEditResource(resource) {
    if (!resource?.id) return;
    router.push(`/vault/${resource.id}/edit`);
  }

  async function handleAccess(resource) {
    resetMessages();
    try {
      const body = await apiSend(`/api/resources/${resource.id}/access`, "POST", {
        sourceSurface: `marketplace_${activeTab}`,
      });
      const targetUrl = body.signedUrl || body.sourceUrl;
      if (!targetUrl) throw new Error("No access URL returned.");
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      if (activeTab === "discover" || activeTab === "account") {
        invalidateTabs(["account"]);
        await refreshMarketplace(activeTab);
      }
    } catch (nextError) {
      setError(nextError.message || "Unable to open resource.");
    }
  }

  function toggleTag(tagId) {
    setResourceForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  }

  function handlePreviewImagesChange(event) {
    const files = Array.from(event.target.files || []);

    if (files.length > MAX_RESOURCE_PREVIEW_IMAGES) {
      setError(`You can upload up to ${MAX_RESOURCE_PREVIEW_IMAGES} preview images.`);
      setResourcePreviewImages(files.slice(0, MAX_RESOURCE_PREVIEW_IMAGES));
      return;
    }

    const tooLarge = files.find((file) => file.size > MAX_RESOURCE_PREVIEW_IMAGE_BYTES);
    if (tooLarge) {
      setError(`\"${tooLarge.name}\" is too large. Max ${Math.round(MAX_RESOURCE_PREVIEW_IMAGE_BYTES / (1024 * 1024))} MB per image.`);
      event.target.value = "";
      setResourcePreviewImages([]);
      return;
    }

    setResourcePreviewImages(files);
  }

  function handleResourceTypeSelect(nextType) {
    const switchingToHosted = nextType === "hosted";
    const hasExternalValues = Boolean(resourceForm.sourceUrl.trim());
    const hasHostedValues = Boolean(resourceFile);

    if (switchingToHosted && hasExternalValues) {
      const confirmed = window.confirm("Switching to Hosted will clear Source URL. Continue?");
      if (!confirmed) return;
    }

    if (!switchingToHosted && hasHostedValues) {
      const confirmed = window.confirm("Switching to External will clear the staged hosted upload. Continue?");
      if (!confirmed) return;
    }

    setResourceForm((prev) => {
      if (prev.resourceType === nextType) {
        return prev;
      }

      if (nextType === "hosted") {
        return {
          ...prev,
          resourceType: "hosted",
          sourceUrl: "",
        };
      }

      return {
        ...prev,
        resourceType: "external",
      };
    });

    if (nextType === "external") {
      setResourceFile(null);
    }
  }

  async function handleResourceSubmit(event) {
    event.preventDefault();
    resetMessages();

    if (!canCreateResources) {
      setError(createResourceRequirementMessage || "You need an approved consultant or creator profile before you can publish vault resources.");
      return;
    }

    if (!resourceForm.title.trim()) {
      setError("Title is required.");
      return;
    }

    if (!resourceForm.resourceFormat) {
      setError("Resource format is required.");
      return;
    }

    if (resourceForm.resourceType === "external" && !resourceForm.sourceUrl.trim()) {
      setError("External resources require a source URL.");
      return;
    }

    if (resourceForm.resourceType === "hosted" && resourceForm.submitForReview && !resourceFile) {
      setError("Hosted resources need a pack upload before they can be sent for review.");
      return;
    }

    startBusyAction(async () => {
      try {
        const createResult = await apiSend("/api/resources", "POST", {
          resource: {
            title: resourceForm.title,
            categoryId: resourceForm.categoryId || null,
            resourceType: resourceForm.resourceType,
            resourceFormat: resourceForm.resourceFormat,
            summary: resourceForm.summary,
            description: resourceForm.description,
            sourceUrl: resourceForm.resourceType === "external" ? resourceForm.sourceUrl : null,
            tagIds: resourceForm.tagIds,
            status: resourceForm.submitForReview ? "pending" : "draft",
          },
        });

        if (resourceForm.resourceType === "hosted" && resourceFile) {
          const form = new FormData();
          form.append("file", resourceFile);
          await apiSend(`/api/resources/${createResult.resource.id}/upload`, "POST", form, true);
        }

        if (resourcePreviewImages.length) {
          const imagesForm = new FormData();
          resourcePreviewImages.forEach((image) => imagesForm.append("images", image));
          await apiSend(`/api/resources/${createResult.resource.id}/images`, "POST", imagesForm, true);
        }

        setResourceForm(DEFAULT_RESOURCE_FORM);
        setResourceFile(null);
        setResourcePreviewImages([]);
        setSuccess("Vault resource created.");
        invalidateTabs(["submit", "account"]);
        await refreshMarketplace("account", { refreshDiscover: false });
        setActiveTab("account");
      } catch (nextError) {
        setError(nextError.message || "Unable to create resource.");
      }
    });
  }

  async function handleSubmitForReview(resource) {
    resetMessages();
    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/${resource.id}`, "PATCH", { resource: { status: "pending" } });
        setSuccess("Resource submitted for review.");
        invalidateTabs(["submit"]);
        await refreshMarketplace("submit", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || "Unable to submit resource for review.");
      }
    });
  }

  async function handleArchive(resource) {
    resetMessages();
    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/${resource.id}`, "DELETE");
        setSuccess("Resource archived.");
        invalidateTabs(["submit", "account"]);
        await refreshMarketplace("submit", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || "Unable to archive resource.");
      }
    });
  }

  async function handleRequestSubmit(event) {
    event.preventDefault();
    resetMessages();
    if (!requestForm.title.trim() || !requestForm.specifications.trim()) {
      setError("Request title and specifications are required.");
      return;
    }

    startBusyAction(async () => {
      try {
        await apiSend("/api/resources/requests", "POST", {
          title: requestForm.title,
          specifications: requestForm.specifications,
          bountyCents: 0,
        });
        setRequestForm(DEFAULT_REQUEST_FORM);
        setSuccess("Resource request created.");
        invalidateTabs(["requests"]);
        await refreshMarketplace("requests", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || "Unable to create request.");
      }
    });
  }

  async function updateRequestStatus(requestId, status) {
    resetMessages();
    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/requests/${requestId}`, "PATCH", { status });
        setSuccess(`Request updated to ${status}.`);
        invalidateTabs(["requests"]);
        await refreshMarketplace("requests", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || "Unable to update request.");
      }
    });
  }

  function updateRequestResponseDraft(requestId, patch) {
    setRequestResponseDrafts((prev) => ({
      ...prev,
      [requestId]: {
        resourceId: "",
        message: "",
        ...(prev[requestId] || {}),
        ...patch,
      },
    }));
  }

  async function submitRequestResponse(request) {
    const draft = requestResponseDrafts[request.id] || {};
    const resourceId = String(draft.resourceId || "").trim();
    const message = String(draft.message || "").trim();

    resetMessages();

    if (!resourceId) {
      setError("Select one of your resources to respond.");
      return;
    }

    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/requests/${request.id}/responses`, "POST", {
          resourceId,
          message,
        });
        setSuccess("Response submitted.");
        updateRequestResponseDraft(request.id, { resourceId: "", message: "" });
        invalidateTabs(["requests"]);
        await refreshMarketplace("requests", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || "Unable to submit response.");
      }
    });
  }

  async function updateRequestResponse(requestId, responseId, action) {
    resetMessages();
    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/requests/${requestId}/responses/${responseId}`, "PATCH", { action });
        const successMessageByAction = {
          accept: "Response accepted and request completed.",
          reject: "Response rejected.",
          withdraw: "Response withdrawn.",
        };
        setSuccess(successMessageByAction[action] || "Response updated.");
        invalidateTabs(["requests", "account"]);
        await refreshMarketplace("requests", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || `Unable to ${action} response.`);
      }
    });
  }

  async function handleCreateOrder(resource) {
    resetMessages();
    startBusyAction(async () => {
      try {
        const result = await apiSend("/api/resources/orders", "POST", { resourceIds: [resource.id] });
        setSuccess("Access has been granted.");
        invalidateTabs(["account"]);
        await refreshMarketplace("account", { refreshDiscover: false });
        setActiveTab("account");
      } catch (nextError) {
        setError(nextError.message || "Unable to create order.");
      }
    });
  }

  async function handleOrderStatus(orderId, status) {
    resetMessages();
    startBusyAction(async () => {
      try {
        await apiSend(`/api/resources/orders/${orderId}`, "PATCH", { status, paymentProvider: "manual" });
        setSuccess(`Order marked ${status}.`);
        invalidateTabs(["account"]);
        await refreshMarketplace("account", { refreshDiscover: false });
      } catch (nextError) {
        setError(nextError.message || `Unable to mark order ${status}.`);
      }
    });
  }

  return (
    <main className="w-full px-0 py-0 lg:min-h-[calc(100vh-8rem)]">
      <div className="lg:flex lg:items-start">
        <aside className="hidden lg:block lg:w-[72px] lg:flex-none lg:self-stretch lg:border-r lg:border-white/10 lg:bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(15,23,42,0.9))] xl:w-20">
          <div className="sticky top-[88px] flex h-[calc(100vh-104px)] flex-col px-1.5 py-3.5 shadow-[20px_0_60px_-45px_rgba(0,0,0,0.9)]">
            <div className="flex justify-center pb-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[13px] border border-white/10 bg-white/[0.06] text-[9px] font-semibold uppercase tracking-[0.16em] text-white">
                LM
              </div>
            </div>

            <div className="space-y-1 border-t border-white/10 pt-3.5">
              {primaryTabs.map((tab) => (
                <SidebarTabButton
                  key={tab.key}
                  active={tab.key === activeTab}
                  label={tab.label}
                  icon={tab.icon}
                  onClick={() => handleTabSelect(tab)}
                />
              ))}
            </div>

            <div className="mt-auto space-y-1 border-t border-white/10 pt-3.5">
              {secondaryTabs.map((tab) => (
                <SidebarTabButton
                  key={tab.key}
                  active={tab.key === activeTab}
                  label={tab.label}
                  icon={tab.icon}
                  onClick={() => handleTabSelect(tab)}
                />
              ))}
            </div>
          </div>
        </aside>

        <div className="relative min-w-0 flex-1 px-4 pb-6 pt-0 sm:px-6 sm:pb-6 sm:pt-0 lg:px-6 lg:py-7 xl:px-8">
          {activeTab === "discover" ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  "radial-gradient(circle at 12% 14%, rgba(56,189,248,0.22), transparent 28%), radial-gradient(circle at 86% 10%, rgba(34,211,238,0.16), transparent 30%), radial-gradient(circle at 52% 74%, rgba(244,114,182,0.1), transparent 36%), linear-gradient(180deg, rgba(2,6,23,0.94) 0%, rgba(10,18,36,0.92) 36%, rgba(12,23,43,0.9) 62%, rgba(15,23,42,0.92) 100%)",
              }}
            />
          ) : null}
          <div className="lg:hidden">
            {mobileNavOpen ? (
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="fixed inset-0 z-30 bg-black/45"
                aria-label="Close vault navigation"
              />
            ) : null}

            <aside
              id="vault-navigation"
              className={[
                "fixed bottom-0 left-0 top-[var(--site-header-height)] z-40 w-[248px] overflow-y-auto border-r border-white/10 bg-slate-950/95 px-3 pb-4 pt-3 shadow-[24px_0_56px_-30px_rgba(0,0,0,0.92)] backdrop-blur-xl transition-[transform,translate,visibility] duration-300",
                mobileNavOpen ? "visible translate-x-0" : "invisible -translate-x-full",
              ].join(" ")}
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">Vault</div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-200"
                  aria-label="Collapse vault navigation"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 6 9 12l6 6" />
                  </svg>
                </button>
              </div>

              <div className="space-y-1.5">
                {tabs.map((tab) => (
                  <MobileSidebarTabButton
                    key={tab.key}
                    active={tab.key === activeTab}
                    label={tab.label}
                    icon={tab.icon}
                    onClick={() => handleTabSelect(tab)}
                  />
                ))}
              </div>
            </aside>

          </div>

          <div className="mt-3 min-w-0 lg:mt-0">
            {activeTab === "discover" ? (
              <VaultDiscoverHeader
                categories={categories}
                filter={discoverFilter}
                onFilterChange={updateDiscoverFilter}
                onBecomeCreator={handleBecomeCreatorClick}
                mobileNavOpen={mobileNavOpen}
                onOpenNavigation={() => setMobileNavOpen(true)}
              />
            ) : null}

          {error ? <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-5 py-4 text-sm text-red-100">{error}</div> : null}
          {authError && session ? <div className="rounded-2xl border border-amber-300/30 bg-amber-500/10 px-5 py-4 text-sm text-amber-100">{authError}</div> : null}
          {success ? <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-100">{success}</div> : null}
          {loading && !isDiscoverInitialLoading ? <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-6 text-sm text-slate-300">Loading vault data...</div> : null}

          <div className="space-y-6">
        {activeTab === "discover" ? (
          <>
            {matchingResources && !isDiscoverInitialLoading ? (
              <DiscoverResults resources={matchingResources} onClear={() => updateDiscoverFilter(DEFAULT_DISCOVER_FILTER)} />
            ) : (
              <>
                <section
                  className="space-y-2 lg:hidden"
                  onTouchStart={handleMobileHeroTouchStart}
                  onTouchMove={handleMobileHeroTouchMove}
                  onTouchEnd={handleMobileHeroTouchEnd}
                >
                  {mobileHeroResource ? <MobileHeroCard resource={mobileHeroResource} /> : isDiscoverInitialLoading ? <HomeCardSkeleton className="h-[252px] w-full" /> : null}

                  {isDiscoverInitialLoading || mobileHeroResources.length > 1 ? (
                    <div className="flex h-6 items-center justify-center">
                      {mobileHeroResources.map((resource, index) => (
                        <button
                          key={resource.id}
                          type="button"
                          onClick={() => setMobileHeroIndex(index)}
                          className="flex h-6 w-6 items-center justify-center rounded-full"
                          aria-pressed={index === mobileHeroIndex}
                          aria-label={`Show featured resource ${index + 1}`}
                        >
                          <span className={index === mobileHeroIndex ? "h-2.5 w-2.5 rounded-full bg-sky-400" : "h-2 w-2 rounded-full bg-slate-500/60"} />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </section>

                <section className={`hidden gap-4 lg:grid ${isDiscoverInitialLoading || spotlightResource ? "lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
                  {heroResource ? (
                    <article className="relative overflow-hidden rounded-[24px] border border-white/10 shadow-[0_18px_52px_-36px_rgba(0,0,0,0.52)] ring-1 ring-white/10" style={{ backgroundImage: heroArtwork?.heroBackground }}>
                      <div className="relative h-full overflow-hidden p-6">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.02))]" />
                        <div className={["pointer-events-none absolute", heroCardVariant.orbClass].join(" ")} />
                        <div className={["pointer-events-none absolute", heroCardVariant.blockClass].join(" ")} />
                        <div className="relative z-10 flex h-full min-h-[286px] flex-col justify-between gap-6">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 max-w-[34rem]">
                              <div className="text-[11px] uppercase tracking-[0.28em] text-sky-300">{heroCardVariant.heroLabel}</div>
                              <h2 className={`${heroCardVariant.heroTitleClass} line-clamp-2 leading-tight`}>
                                <ResourceLink href={`/vault/${heroResource.id}`} className="relative block hover:text-sky-100">{heroResource.title}</ResourceLink>
                              </h2>
                              <p className={heroCardVariant.heroSummaryClass}>{heroResource.summary || heroResource.description || "Open the resource to review the full pack details."}</p>
                            </div>
                            <ResourceOwnerBadge
                              resource={heroResource}
                              className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border border-white/20 text-base font-semibold text-slate-950 shadow-[0_10px_26px_-12px_rgba(255,255,255,0.7)]"
                              style={{ backgroundImage: heroArtwork?.chipBackground }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3.5">
                            <ResourceFormatChip format={heroResource.resourceFormat} />
                            <HomeResourceAction href={`/vault/${heroResource.id}`} className="px-4.5 py-2.5 text-sm" tooltip="View the full resource">
                              View resource
                            </HomeResourceAction>
                          </div>
                        </div>
                      </div>
                    </article>
                  ) : isDiscoverInitialLoading ? (
                    <HomeHeroLoading />
                  ) : (
                    <EmptyState title="No featured resources available." body="New resources will appear here once they’re approved." />
                  )}

                  {isDiscoverInitialLoading ? <HomeHeroLoading /> : spotlightResource ? (
                    <PromoRail spotlightResource={spotlightResource} supportingResources={supportingResources} />
                  ) : null}
                </section>

                <ScrollShelf title="Trending resources">
                  {isDiscoverInitialLoading ? <HomeShelfLoading /> : trendingResources.length ? trendingResources.map((resource) => (
                    <MarketplaceShelfCard key={resource.id} resource={resource} />
                  )) : <div className="py-2 text-sm text-slate-400">Trending resources will appear once usage data builds up.</div>}
                </ScrollShelf>

                <ScrollShelf title="Recently added resources">
                  {isDiscoverInitialLoading ? <HomeShelfLoading /> : homeShelfResources.length ? homeShelfResources.map((resource) => (
                    <MarketplaceShelfCard key={resource.id} resource={resource} />
                  )) : <div className="py-2 text-sm text-slate-400">New resources will appear here as the catalogue grows.</div>}
                </ScrollShelf>
              </>
            )}

            {!matchingResources && activeHomeRequests.length ? (
              <ScrollShelf
                title="Active resource requests"
                subtitle="Current demand from the vault. Respond in the Requests workspace."
                metaLabel={`${activeHomeRequests.length} active`}
              >
                {activeHomeRequests.map((request) => (
                  <ActiveRequestShelfCard key={request.id} request={request} />
                ))}
              </ScrollShelf>
            ) : null}

            <section className="rounded-[28px] border border-white/12 bg-[linear-gradient(145deg,rgba(8,47,73,0.44),rgba(15,23,42,0.9)_48%,rgba(2,6,23,0.95))] p-5 shadow-[0_26px_62px_-42px_rgba(14,165,233,0.6)] ring-1 ring-white/10 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white sm:text-xl">Full Vault library</h2>
                  <p className="mt-1.5 text-sm text-slate-200/85">Search, filter and sort the entire collection.</p>
                </div>
                <Link
                  href="/vault/resources"
                  className="group inline-flex items-center justify-center gap-2 rounded-full border border-sky-200/45 bg-[linear-gradient(135deg,rgba(56,189,248,0.92),rgba(14,165,233,0.9)_52%,rgba(2,132,199,0.96))] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_18px_36px_-18px_rgba(14,165,233,0.95)] ring-1 ring-white/30 transition hover:-translate-y-0.5 hover:border-sky-100/60 hover:shadow-[0_24px_44px_-20px_rgba(14,165,233,1)]"
                >
                  <span>Browse all resources</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 transition group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14" />
                    <path d="m13 6 6 6-6 6" />
                  </svg>
                </Link>
              </div>
            </section>

          </>
        ) : null}

        {activeTab === "submit" ? (
          <SectionCard>
            <div className="space-y-6">
              <section className="relative overflow-hidden rounded-[26px] border border-sky-300/20 bg-[radial-gradient(circle_at_88%_12%,rgba(56,189,248,0.28),transparent_28%),linear-gradient(135deg,rgba(8,47,73,0.9),rgba(15,23,42,0.96)_54%,rgba(2,6,23,0.98))] px-5 py-6 shadow-[0_26px_62px_-38px_rgba(14,165,233,0.64)] sm:px-6 sm:py-7">
                <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border border-sky-100/15 bg-sky-300/10" />
                <div className="pointer-events-none absolute bottom-[-4rem] right-[16%] h-28 w-28 rotate-12 rounded-[24px] border border-white/10 bg-white/[0.04]" />
                <div className="relative max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/20 bg-sky-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-100">
                    Creator workspace
                  </div>
                  <h2 className="mt-3 text-2xl font-semibold leading-tight text-white sm:text-3xl">Have something worth sharing?</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Publish a practical pack or trusted external source for the mining community. Add the context people need, then send it through for review.</p>
                  <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
                    <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">Hosted packs</span>
                    <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">External sources</span>
                    <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">Review before publishing</span>
                  </div>
                </div>
              </section>
              {canCreateResources ? (
                <form className="space-y-5" onSubmit={handleResourceSubmit}>
                    <section className="overflow-hidden rounded-[28px] border border-sky-300/20 bg-[linear-gradient(150deg,rgba(14,116,144,0.22),rgba(15,23,42,0.92))] shadow-[0_24px_54px_-40px_rgba(14,165,233,0.7)] ring-1 ring-white/10">
                      <div className="border-b border-white/10 px-5 py-4 sm:px-6">
                        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-100/90">Create resource</div>
                        <div className="mt-2 text-lg font-semibold text-white">Start with the practical value</div>
                        <p className="mt-1 text-sm text-slate-300">Work through the details below, then choose when to send it for review.</p>
                      </div>
                    </section>

                    <CreateFlowSection
                      step="1"
                      title="What should people call this resource?"
                      subtitle="Start with a practical title and explain the value clearly."
                      completed={createSectionCompletion.details}
                      onToggleComplete={(nextValue) => setCreateSectionCompletion((prev) => ({ ...prev, details: nextValue }))}
                    >
                          <Field label="Title">
                            <TextInput value={resourceForm.title} onChange={(event) => setResourceForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Open pit drill and blast sign-off pack" required />
                          </Field>
                          <Field label="Summary">
                            <TextArea rows={3} value={resourceForm.summary} onChange={(event) => setResourceForm((prev) => ({ ...prev, summary: event.target.value }))} placeholder="Explain the practical use of this file pack or source." />
                          </Field>
                          <Field label="Description">
                            <TextArea rows={6} value={resourceForm.description} onChange={(event) => setResourceForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="Add context, expected use, assumptions, and what a downloader should know before opening the files." />
                          </Field>
                    </CreateFlowSection>

                    <CreateFlowSection
                      step="2"
                      title="Choose delivery type and classification"
                      subtitle="Pick one delivery mode so the form only asks for relevant source details."
                      completed={createSectionCompletion.classify}
                      onToggleComplete={(nextValue) => setCreateSectionCompletion((prev) => ({ ...prev, classify: nextValue }))}
                    >
                          <Field
                            label={(
                              <span className="inline-flex items-center gap-2">
                                <span>Resource delivery</span>
                                <InlineHelpTip label="Resource delivery help">
                                  Hosted pack means your file lives in vault storage. External source means users are redirected to a URL hosted elsewhere.
                                </InlineHelpTip>
                              </span>
                            )}
                            hint={resourceForm.resourceType === "hosted"
                              ? "Hosted mode selected. External source details are cleared and hidden."
                              : "External mode selected. Any staged hosted upload is cleared and hidden."}
                          >
                            <div className="grid gap-3 sm:grid-cols-2">
                              {RESOURCE_TYPE_OPTIONS.map((option) => {
                                const active = resourceForm.resourceType === option.value;
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => handleResourceTypeSelect(option.value)}
                                    className={[
                                      "rounded-2xl border px-4 py-3 text-left transition",
                                      active
                                        ? "border-sky-300/50 bg-[linear-gradient(160deg,rgba(56,189,248,0.2),rgba(14,116,144,0.18))] ring-1 ring-sky-300/30"
                                        : "border-white/12 bg-slate-950/40 hover:border-white/25 hover:bg-white/[0.06]",
                                    ].join(" ")}
                                    aria-pressed={active}
                                  >
                                    <div className="text-sm font-semibold text-white">{option.title}</div>
                                    <div className="mt-1 text-xs leading-5 text-slate-300">{option.description}</div>
                                    <div className="mt-2 text-[11px] leading-5 text-slate-400">{option.hint}</div>
                                  </button>
                                );
                              })}
                            </div>
                          </Field>

                          <div className="grid gap-5 md:grid-cols-2">
                            <Field label="Category">
                              <Select value={resourceForm.categoryId} onChange={(event) => setResourceForm((prev) => ({ ...prev, categoryId: event.target.value }))}>
                                <option value="">Select category</option>
                                {categories.map((category) => (
                                  <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                              </Select>
                            </Field>
                          </div>
                          <Field label="Resource format" hint="Used to display the vault icon for this resource.">
                            <Select value={resourceForm.resourceFormat} onChange={(event) => setResourceForm((prev) => ({ ...prev, resourceFormat: event.target.value }))} required>
                              {RESOURCE_FORMAT_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                              ))}
                            </Select>
                          </Field>
                    </CreateFlowSection>

                    <CreateFlowSection
                      step="3"
                      title="Add delivery details"
                      subtitle={resourceForm.resourceType === "hosted"
                        ? "Upload the hosted pack that vault users will access."
                        : "Add the external source details users will open."}
                      completed={createSectionCompletion.source}
                      onToggleComplete={(nextValue) => setCreateSectionCompletion((prev) => ({ ...prev, source: nextValue }))}
                    >
                          <div className="rounded-2xl border border-white/12 bg-slate-950/35 px-4 py-3 text-xs text-slate-300">
                            {resourceForm.resourceType === "hosted"
                              ? "Hosted resources: upload one pack file. Source name and URL are hidden for this mode."
                              : "External resources: add source name and a valid https URL. Pack upload is hidden for this mode."}
                          </div>
                          {resourceForm.resourceType === "external" ? (
                            <div className="grid gap-5 md:grid-cols-1">
                              <Field label="Source URL">
                                <TextInput value={resourceForm.sourceUrl} onChange={(event) => setResourceForm((prev) => ({ ...prev, sourceUrl: event.target.value }))} placeholder="https://..." />
                              </Field>
                            </div>
                          ) : (
                            <Field label="Hosted pack upload" hint="ZIP, PDF, Office docs, text, and JSON are supported in this first pass.">
                              <input
                                type="file"
                                onChange={(event) => setResourceFile(event.target.files?.[0] || null)}
                                className="block w-full rounded-2xl border border-dashed border-white/15 bg-slate-950/60 px-4 py-4 text-sm text-slate-300"
                              />
                            </Field>
                          )}
                          <Field label="Preview images" hint="Optional. Up to 3 images, JPG/PNG/WEBP, max 5 MB each.">
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              onChange={handlePreviewImagesChange}
                              className="block w-full rounded-2xl border border-dashed border-white/15 bg-slate-950/60 px-4 py-4 text-sm text-slate-300"
                            />
                            {resourcePreviewImages.length ? (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {resourcePreviewImages.map((image) => (
                                  <span key={`${image.name}-${image.size}`} className="inline-flex max-w-full items-center rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300">
                                    <span className="truncate">{image.name}</span>
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </Field>
                      </CreateFlowSection>

                      <CreateFlowSection
                        step="4"
                        title="Finalize discovery and publish settings"
                        subtitle="Choose your submission preference and publish settings."
                        showCompleteToggle={false}
                      >
                          <label className="flex items-start gap-3 rounded-[20px] border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
                            <input
                              type="checkbox"
                              checked={resourceForm.submitForReview}
                              onChange={(event) => setResourceForm((prev) => ({ ...prev, submitForReview: event.target.checked }))}
                              className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950/70 text-sky-500"
                            />
                            <span>
                              <span className="block font-semibold text-white">Send this resource for review immediately</span>
                              <span className="mt-1 block text-slate-400">Hosted resources need a file upload before they can move into review.</span>
                            </span>
                          </label>
                          <div className="rounded-[20px] border border-white/10 bg-[linear-gradient(180deg,rgba(56,189,248,0.08),rgba(15,23,42,0.58))] p-4 text-sm text-slate-300">
                            <div className="font-semibold text-white">Launch limits currently applied</div>
                            <div className="mt-2">10 active hosted resources, 25 MB max hosted pack size, up to 3 preview images (5 MB each), and 250 MB total hosted storage per user.</div>
                          </div>
                          <div className="inline-flex items-center rounded-full border border-sky-300/30 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-sky-100">
                            Current mode: {resourceForm.resourceType === "hosted" ? "Hosted pack" : "External source"}
                          </div>
                          <button
                            type="submit"
                            disabled={busyAction}
                            className="w-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:from-sky-400 hover:to-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {busyAction ? "Saving resource..." : "Create resource"}
                          </button>
                    </CreateFlowSection>
                </form>
              ) : (
                <section className="relative overflow-hidden rounded-[28px] border border-amber-300/25 bg-[radial-gradient(circle_at_88%_12%,rgba(251,191,36,0.16),transparent_28%),linear-gradient(145deg,rgba(120,53,15,0.34),rgba(15,23,42,0.88)_58%,rgba(2,6,23,0.96))] p-5 text-sm text-slate-300 shadow-[0_26px_62px_-42px_rgba(245,158,11,0.46)] ring-1 ring-amber-300/10 sm:p-6">
                  <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border border-amber-100/15 bg-amber-300/10" />
                  <div className="relative max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-100">
                      <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.95)]" />
                      {signedIn ? "Publishing profile required" : "Sign in required"}
                    </div>
                    <h3 className="mt-4 text-xl font-semibold text-white">
                      {signedIn ? "Your account is not yet approved to publish" : "Sign in to start publishing"}
                    </h3>
                    <p className="mt-2 max-w-xl leading-7 text-slate-200">
                      {signedIn
                        ? "You are signed in, but this account does not currently have an approved consultant or creator profile connected for Vault publishing."
                        : "Sign in or create a free account, then add a consultant or creator profile to publish resources in Vault."}
                    </p>
                    <div className="mt-4 rounded-2xl border border-amber-200/15 bg-slate-950/25 px-4 py-3 text-xs leading-5 text-amber-50/90">
                      {createResourceRequirementMessage || "Vault publishing is available to approved consultant and creator profiles."}
                    </div>
                    {signedIn ? <p className="mt-3 text-xs font-medium text-amber-100/90">Creating a public creator profile is free.</p> : null}
                    <div className="mt-5 flex flex-wrap gap-3">
                      {signedIn ? (
                        <>
                          <Link href="/consultants/new?profileType=creator" className="inline-flex rounded-full border border-amber-200/35 bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 shadow-[0_14px_28px_-18px_rgba(251,191,36,0.82)] transition hover:-translate-y-0.5 hover:bg-amber-100">
                            Create creator profile
                          </Link>
                          <Link href="/account?tab=profiles" className="inline-flex rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.14]">
                            Check profile status
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link href={`/login?redirect=${encodeURIComponent("/vault/submit")}`} className="inline-flex rounded-full border border-amber-200/35 bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 shadow-[0_14px_28px_-18px_rgba(251,191,36,0.82)] transition hover:-translate-y-0.5 hover:bg-amber-100">
                            Log in
                          </Link>
                          <Link href={`/signup?redirect=${encodeURIComponent("/vault/submit")}`} className="inline-flex rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.14]">
                            Create free account
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>
          </SectionCard>
        ) : null}

        {activeTab === "account" ? (
          <div className="space-y-6">
            <SectionCard title="My Vault" subtitle="Move between your library and created listings with a single account workspace.">
              <div className="space-y-6">
                <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex min-w-max gap-3">
                    {accountAreas.map((area) => (
                      <AccountTopTab
                        key={area.key}
                        active={accountArea === area.key}
                        label={area.label}
                        meta={area.meta}
                        onClick={() => setAccountArea(area.key)}
                      />
                    ))}
                  </div>
                </div>

                {accountArea === "library" ? (
                  library.length ? (
                    <div className="space-y-4">
                      {accountPaging.library?.hasMore ? (
                        <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
                          Showing the most recent {accountPaging.library.limit} library items for faster loading.
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between gap-3 rounded-[24px] border border-white/10 bg-[linear-gradient(135deg,rgba(14,165,233,0.14),rgba(15,23,42,0.22))] px-4 py-3 text-sm text-slate-200 sm:px-5">
                        <div>
                          <div className="font-semibold text-white">Gallery view</div>
                          <div className="mt-1 text-slate-300">Your library uses curated one-row shelves with a featured lead card and quick-scroll controls.</div>
                        </div>
                        <div className="hidden rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200 sm:block">
                          {library.length} items
                        </div>
                      </div>

                      <GalleryShelf
                        title="Recently added"
                        subtitle="Your newest or most recently updated resources in a consistent visual layout."
                        items={libraryShelves.recentlyAdded}
                        emptyTitle="No library items yet."
                        emptyBody="Resources will appear here once you gain access or publish them yourself."
                      />

                      <GalleryShelf
                        title="Shared with you"
                        subtitle="Resources added by other contributors that you can access from your library."
                        items={libraryShelves.teamResources}
                        emptyTitle="No shared resources yet."
                        emptyBody="Resources shared by other contributors will appear here when available."
                      />
                    </div>
                  ) : (
                    <EmptyState title="Your library is empty." body="Resources will appear here once you gain access." />
                  )
                ) : null}

                {accountArea === "created" ? (
                  <div className="space-y-4">
                    {accountPaging.created?.hasMore ? (
                      <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
                        Showing the most recent {accountPaging.created.limit} created resources for faster loading.
                      </div>
                    ) : null}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300 ring-1 ring-white/10">
                      Select Edit resource on any card to open the full-page editor.
                    </div>
                    {myResources.length ? myResources.map((resource) => (
                      <CreatedResourceCard
                        key={resource.id}
                        resource={resource}
                        onEdit={beginEditResource}
                        onSubmitForReview={handleSubmitForReview}
                        onArchive={handleArchive}
                      />
                    )) : <EmptyState title="No created resources yet." body="Create a hosted pack or external listing in Submit, then manage its metadata here." />}
                  </div>
                ) : null}

              </div>
            </SectionCard>
          </div>
        ) : null}

        {activeTab === "requests" ? (
          <SectionCard>
            <section className="relative mb-6 overflow-hidden rounded-[26px] border border-sky-300/20 bg-[radial-gradient(circle_at_88%_12%,rgba(56,189,248,0.28),transparent_28%),linear-gradient(135deg,rgba(8,47,73,0.9),rgba(15,23,42,0.96)_54%,rgba(2,6,23,0.98))] px-5 py-6 shadow-[0_26px_62px_-38px_rgba(14,165,233,0.64)] sm:px-6 sm:py-7">
              <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border border-sky-100/15 bg-sky-300/10" />
              <div className="pointer-events-none absolute bottom-[-4rem] right-[16%] h-28 w-28 rotate-12 rounded-[24px] border border-white/10 bg-white/[0.04]" />
              <div className="relative max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/20 bg-sky-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-100">
                  Community demand
                </div>
                <h2 className="mt-3 text-2xl font-semibold leading-tight text-white sm:text-3xl">Need something that isn&apos;t built yet?</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Describe the tool, template, dataset, or workflow you need. Vault creators can respond with an existing resource or build the missing piece.</p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
                  <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">{requests.filter((request) => request.status === "open").length} open requests</span>
                  <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">{requests.filter((request) => request.status === "claimed").length} in progress</span>
                  <span className="rounded-full border border-white/12 bg-white/[0.08] px-3 py-1.5 text-slate-100">Post a need. Get a response.</span>
                </div>
              </div>
            </section>
            <div className="grid gap-6 lg:grid-cols-[0.9fr,1.1fr]">
              <form className="space-y-4 rounded-[26px] border border-sky-300/20 bg-[linear-gradient(180deg,rgba(14,116,144,0.16),rgba(255,255,255,0.035))] p-5 shadow-[0_24px_54px_-40px_rgba(14,165,233,0.7)] ring-1 ring-white/10" onSubmit={handleRequestSubmit}>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-200">Post a request</div>
                  <h3 className="mt-1 text-lg font-semibold text-white">Make the brief useful</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-300">Specific context helps creators decide whether they can help.</p>
                </div>
                <Field label="Request title">
                  <TextInput value={requestForm.title} onChange={(event) => setRequestForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Queensland open pit drill pattern spreadsheet" />
                </Field>
                <Field label="Specifications">
                  <TextArea rows={6} value={requestForm.specifications} onChange={(event) => setRequestForm((prev) => ({ ...prev, specifications: event.target.value }))} placeholder="Describe the required file, intended workflow, expected format, and any constraints." />
                </Field>
                <button type="submit" disabled={busyAction} className="w-full rounded-full border border-sky-200/50 bg-sky-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_14px_28px_-18px_rgba(56,189,248,0.9)] transition hover:-translate-y-0.5 hover:border-white hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50">
                  Create request
                </button>
              </form>
              <div className="space-y-4">
                {requests.length ? requests.map((request) => (
                  <article key={request.id} className="rounded-[26px] border border-white/10 bg-[linear-gradient(140deg,rgba(255,255,255,0.08),rgba(255,255,255,0.025))] p-5 shadow-[0_20px_48px_-38px_rgba(0,0,0,0.82)] ring-1 ring-white/10 transition hover:border-sky-200/25 hover:bg-white/[0.06]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-white">{request.title}</h3>
                          <Badge tone={statusTone(request.status)}>{request.status}</Badge>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-300">{request.specifications}</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-slate-950/25 px-3 py-2 text-right text-xs text-slate-400">
                        <div className="font-medium text-slate-300">Posted</div>
                        <div className="mt-1">{formatDate(request.createdAt) || "Recently"}</div>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {request.requesterUserId === currentUserId && (request.status === "open" || request.status === "claimed") ? (
                        <button type="button" onClick={() => updateRequestStatus(request.id, "cancelled")} className="rounded-full border border-red-300/25 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-500/15">
                          Cancel
                        </button>
                      ) : null}
                      {request.requesterUserId === currentUserId && request.status === "completed" ? (
                        <button type="button" onClick={() => updateRequestStatus(request.id, "open")} className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/[0.08]">
                          Reopen
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/28 p-4">
                      <div className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Responses</div>
                      {(requestResponsesByRequestId[request.id] || []).length ? (
                        <div className="space-y-2.5">
                          {(requestResponsesByRequestId[request.id] || []).map((response) => (
                            <div key={response.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="line-clamp-1 text-sm font-semibold text-white">{response.resourceTitle || "Linked resource"}</div>
                                  <div className="mt-1 text-xs text-slate-400">{response.responderUserId === currentUserId ? "Your response" : "Responder submission"}</div>
                                </div>
                                <Badge tone={statusTone(response.status)}>{response.status}</Badge>
                              </div>
                              {response.message ? <p className="mt-2 text-xs leading-5 text-slate-300">{response.message}</p> : null}
                              <div className="mt-3 flex flex-wrap gap-2">
                                {request.requesterUserId === currentUserId && response.status === "submitted" && request.status !== "cancelled" ? (
                                  <button type="button" onClick={() => updateRequestResponse(request.id, response.id, "accept")} className="rounded-full border border-emerald-300/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/15">
                                    Accept response
                                  </button>
                                ) : null}
                                {request.requesterUserId === currentUserId && response.status === "submitted" ? (
                                  <button type="button" onClick={() => updateRequestResponse(request.id, response.id, "reject")} className="rounded-full border border-red-300/25 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-100 transition hover:bg-red-500/15">
                                    Reject
                                  </button>
                                ) : null}
                                {response.responderUserId === currentUserId && response.status === "submitted" ? (
                                  <button type="button" onClick={() => updateRequestResponse(request.id, response.id, "withdraw")} className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/[0.08]">
                                    Withdraw
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-sm text-slate-400">No responses yet.</div>
                      )}
                    </div>

                    {request.requesterUserId !== currentUserId && request.status !== "cancelled" && request.status !== "completed" ? (
                      <div className="mt-4 rounded-2xl border border-sky-400/20 bg-sky-500/8 p-4">
                        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">Respond with your resource</div>
                        <div className="mt-3 space-y-3">
                          <Select
                            value={requestResponseDrafts[request.id]?.resourceId || ""}
                            onChange={(event) => updateRequestResponseDraft(request.id, { resourceId: event.target.value })}
                          >
                            <option value="">Select one of your resources</option>
                            {myResources.map((resource) => (
                              <option key={resource.id} value={resource.id}>{resource.title}</option>
                            ))}
                          </Select>
                          <TextArea
                            rows={3}
                            value={requestResponseDrafts[request.id]?.message || ""}
                            onChange={(event) => updateRequestResponseDraft(request.id, { message: event.target.value })}
                            placeholder="Optional note for the requester"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => submitRequestResponse(request)}
                              disabled={busyAction}
                              className="rounded-full border border-sky-300/30 bg-sky-500/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-500/18 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Submit response
                            </button>
                            <Link href="/vault?tab=submit&submit=create" className="rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08]">
                              Need to upload first?
                            </Link>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </article>
                )) : <EmptyState title="No requests yet." body="Use requests to seed the vault with practical file demand before creators publish the finished asset." />}
              </div>
            </div>
          </SectionCard>
        ) : null}

      </div>
        </div>
      </div>
      </div>

      {authPromptResourceHref ? (
        <div className="fixed inset-0 z-[140] flex items-center justify-center px-4 py-6">
          <button
            type="button"
            onClick={closeAuthPrompt}
            className={[
              "absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] transition-opacity duration-200",
              authPromptVisible ? "opacity-100" : "opacity-0",
            ].join(" ")}
            aria-label="Close sign in prompt"
          />
          <section className={[
            "relative w-full max-w-xl overflow-hidden rounded-[28px] border border-white/20 bg-[linear-gradient(155deg,rgba(56,189,248,0.18),rgba(15,23,42,0.9)_42%,rgba(2,6,23,0.94)_100%)] p-6 shadow-[0_42px_110px_-48px_rgba(0,0,0,0.95)] ring-1 ring-sky-200/35 backdrop-blur-2xl transition-all duration-200 sm:p-7",
            authPromptVisible ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-[0.98] opacity-0",
          ].join(" ")}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-100/90">Account required</div>
            <div className="mt-2 text-2xl font-semibold leading-tight text-white">Sign in or create a free account to open this resource.</div>
            <p className="mt-3 text-sm leading-7 text-slate-200/90">
              Creating an account is free and quick. You can browse freely while signed out; an account lets us manage your vault access and library.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/login?redirect=${encodeURIComponent(authPromptResourceHref)}`} className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100">
                Sign in
              </Link>
              <Link href={`/signup?redirect=${encodeURIComponent(authPromptResourceHref)}`} className="rounded-full border border-white/20 bg-white/[0.08] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/[0.14]">
                Create account
              </Link>
              <button
                type="button"
                onClick={closeAuthPrompt}
                className="rounded-full border border-white/14 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.1]"
              >
                Not now
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}


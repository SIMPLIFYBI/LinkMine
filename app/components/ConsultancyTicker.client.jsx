"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { useTheme } from "@/app/components/ThemeProvider";
import { sendGaEvent } from "@/lib/ga4Client";
import { consultantPublicPath } from "@/lib/consultantUrls";

// Seconds each item takes to cross the screen; keeps speed constant whatever the item count.
const SECONDS_PER_ITEM = 4;

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");
}

function LogoTile({ src, name }) {
  const [broken, setBroken] = useState(false);

  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-black/5">
      {broken ? (
        <span className="text-[10px] font-semibold text-slate-600">{initials(name)}</span>
      ) : (
        <img
          src={src}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="h-full w-full object-contain p-0.5"
        />
      )}
    </span>
  );
}

function TickerItems({ items, isLight, hidden }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item.id} className="flex items-center">
          <Link
            href={consultantPublicPath(item)}
            prefetch={false}
            tabIndex={hidden ? -1 : undefined}
            onClick={() => sendGaEvent("consultancy_ticker_click", { consultant_id: item.id })}
            className={`flex items-center gap-2 rounded-md px-3 py-1 text-sm font-medium whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 ${
              isLight ? "text-slate-700 hover:text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            <LogoTile src={item.logoUrl} name={item.name} />
            <span className="max-w-[16rem] truncate">{item.name}</span>
          </Link>
          <span aria-hidden="true" className={isLight ? "text-slate-300" : "text-slate-600"}>
            •
          </span>
        </li>
      ))}
    </ul>
  );
}

function ConsultancyTicker({ items }) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  if (!items?.length) return null;

  return (
    <section
      aria-label="Consultancies on YouMine"
      className={`consultancy-ticker ${
        isLight ? "border-b border-slate-200/80 bg-white/80 backdrop-blur-xl" : "bg-slate-900/60 backdrop-blur"
      }`}
    >
      <div
        className="consultancy-ticker-track flex h-11 w-max items-center"
        style={{ "--ticker-duration": `${items.length * SECONDS_PER_ITEM}s` }}
      >
        {/* Two identical copies so the loop is seamless; the second is hidden from assistive tech. */}
        <TickerItems items={items} isLight={isLight} />
        <TickerItems items={items} isLight={isLight} hidden />
      </div>
    </section>
  );
}

export default memo(ConsultancyTicker);

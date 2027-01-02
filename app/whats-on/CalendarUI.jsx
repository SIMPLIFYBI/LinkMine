"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarPlus, Check, ChevronRight, Copy, ExternalLink, X } from "lucide-react";
import { calendarFile, dateOf, firstDay, kindLabel, listingPath, locationOf, statusLabels, timeRange, webUrl } from "@/lib/whatsOn.mjs";
import s from "./whatsOn.module.css";

export async function api(path, { method = "GET", body, signal } = {}) {
  const response = await fetch(path, {
    method, signal, cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "We couldn't complete that request. Please try again.");
  return data;
}

export function useData(path, version = 0) {
  const [result, setResult] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    api(path, { signal }).then(data => {
      if (!signal.aborted) setResult({ path, data, version, attempt });
    }).catch(error => {
      if (!signal.aborted) setResult({ path, error: error.message, version, attempt });
    });
    return () => controller.abort();
  }, [path, version, attempt]);
  const matches = path && result.path === path;
  const loading = !!path && (!matches || result.version !== version || result.attempt !== attempt);
  return { loading, data: matches ? result.data : null, error: matches && !loading ? result.error : null, retry: () => retry(a => a + 1) };
}

export function Dialog({ title, onClose, children, wide = false, busy = false }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const root = document.documentElement;
    const prev = root.style.overflow;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      dialog.close();
      root.style.overflow = prev;
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} className={s.dialog} data-wide={wide}
      onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={s.dialogBody}>
        <div className={s.dialogHead}>
          <h2 id={id}>{title}</h2>
          <button type="button" className={s.icon} aria-label="Close" disabled={busy} onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ErrorNotice({ message, retry }) {
  if (!message) return null;
  return <div role="alert" className={s.error}>{message}{retry && <button type="button" onClick={retry}>Try again</button>}</div>;
}

export function Status({ value }) {
  return <span className={s.status} data-status={value}>{statusLabels[value] || value}</span>;
}

export function ListingRow({ item, onOpen, status, meta }) {
  const date = new Date(item.starts_at);
  return (
    <button type="button" className={s.listing} data-kind={item.type} onClick={() => onOpen(item)}>
      <time className={s.dateBlock} dateTime={firstDay(item)}>
        {date.toLocaleDateString("en-AU", { month: "short" })}<strong>{date.getDate()}</strong>
      </time>
      <span className={s.rowText}>
        <span className={s.kicker}>{kindLabel(item)}<span>{date.toLocaleDateString("en-AU", { weekday: "short" })} · {timeRange(item)}</span></span>
        <strong>{item.title}</strong>
        <span>{[item.provider_name || item.organizer_name, locationOf(item)].filter(Boolean).join(" · ")}</span>
      </span>
      {(status || meta) && <span className={s.rowMeta}>{meta || <Status value={status} />}</span>}
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  );
}

export function download(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function ShareTools({ item }) {
  const [copied, setCopied] = useState("");
  const path = listingPath(item);
  async function share() {
    const link = window.location.origin + path;
    try {
      await navigator.clipboard.writeText(link);
      setCopied("done");
    } catch { setCopied(link); }
  }
  return (
    <>
      <div className={s.actions}>
        <button type="button" className={s.secondary} onClick={() => download(calendarFile(item, window.location.origin), "text/calendar;charset=utf-8", "YouMine-" + firstDay(item) + ".ics")}>
          <CalendarPlus size={17} />Add to calendar
        </button>
        <button type="button" className={s.secondary} onClick={share}>
          {copied === "done" ? <><Check size={16} />Link copied</> : <><Copy size={16} />Copy link</>}
        </button>
      </div>
      {copied && copied !== "done" && <input aria-label="Share link" value={copied} readOnly onFocus={e => e.target.select()} />}
    </>
  );
}

export function ExternalLinkButton({ href, children, primary }) {
  const url = webUrl(href);
  return url ? <a className={primary ? s.primary : s.secondary} href={url} target="_blank" rel="noopener noreferrer">
    {children}<ExternalLink size={16} />
  </a> : null;
}

export function Schedule({ item }) {
  return <span>{dateOf(item.starts_at)} · {timeRange(item)}</span>;
}

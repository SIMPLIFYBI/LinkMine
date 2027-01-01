"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Box, Check, Search, UsersRound, X } from "lucide-react";
import { directoryPath, homeSearchResults, homeSearchIndex, submitHomeSearch } from "@/lib/homeProjects.mjs";
import styles from "./DiscoveryHome.module.css";

const SetSource = createContext(null);

// The search stays mounted and usable while the directory streams in.
export function DirectorySource({ data }) {
  const setSource = useContext(SetSource);
  useEffect(() => { setSource(data); }, [data, setSource]);
  const total = data.categories.reduce((sum, group) => sum + group.services.length, 0);
  if (!total) return <>Compare specialists by service and location.</>;
  return <>Compare specialists across {total} services in {data.categories.length} categories.</>;
}

function HomeSearch({ source, shortcuts, market, onChoose }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [submitted, setSubmitted] = useState(false);
  const field = useRef(null);
  const results = useRef(null);
  const list = useRef(null);
  const id = useId();
  const router = useRouter();
  const index = useMemo(() => homeSearchIndex(market, source.categories, source.tools, source.people, shortcuts),
    [market, source, shortcuts]);
  const term = query.trim();
  const { suggestions, groups } = useMemo(() => homeSearchResults(index, term, market), [index, term, market]);
  const choices = [...suggestions, ...groups];

  const visible = open && choices.length > 0;
  useEffect(() => {
    if (visible && selected >= 0) list.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected, visible]);
  useEffect(() => {
    if (!submitted) return;
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "nearest" });
  }, [submitted]);

  function closeResults() {
    setSubmitted(false);
    field.current?.focus();
    setOpen(false);
  }

  function activate(choice) {
    setOpen(false);
    setSelected(-1);
    if (!choice) {
      // Free text can describe both a tool and a service. Offer both destinations.
      setSubmitted(true);
      return;
    }
    setSubmitted(false);
    if (choice.project) {
      setQuery("");
      onChoose(choice.project);
      document.getElementById("project-title")?.focus();
    } else {
      router.push(choice.href);
    }
  }

  return (
    <form role="search" action="/consultants"
      onSubmit={(event) => { event.preventDefault(); activate(submitHomeSearch(choices, selected, visible, term)); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setSelected(-1); } }}>
      <div className={styles.search}>
        <input type="hidden" name="market" value={market} />
        <Search aria-hidden="true" size={20} />
        <input
          type="search" role="combobox" name="q" aria-label="Search services, consultants and tools"
          aria-expanded={visible} aria-controls={visible ? id : undefined} aria-autocomplete="list"
          aria-activedescendant={visible && choices[selected] ? id + "-" + selected : undefined}
          placeholder="Search tools and services" autoComplete="off" maxLength={100} value={query} ref={field} required pattern=".*\S.*"
          onFocus={() => { setSubmitted(false); setOpen(true); }}
          onClick={() => { setSubmitted(false); setOpen(true); }}
          onChange={(e) => { setSubmitted(false); setQuery(e.target.value); setOpen(true); setSelected(-1); }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && visible) { e.preventDefault(); setOpen(false); setSelected(-1); }
            if (!choices.length || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
            e.preventDefault();
            setOpen(true);
            setSelected(e.key === "ArrowUp"
              ? (selected <= 0 ? choices.length - 1 : selected - 1)
              : (selected + 1) % choices.length);
          }}
        />
        <button type="submit" aria-label="Search"><span>Search</span><ArrowRight size={18} aria-hidden="true" /></button>
        {visible && (
          <ul className={styles.options} id={id} ref={list} role="listbox" aria-label="Suggestions">
            {choices.map((row, i) => (
              <li key={row.href || row.project} id={id + "-" + i} role="option" aria-selected={i === selected}
                onMouseDown={(e) => e.preventDefault()} onClick={() => activate(row)}>
                <span>{row.title}</span><small>{row.type}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {submitted && (
        <section className={styles.results} aria-label="Search results" ref={results} tabIndex={-1}
          onKeyDown={e => { if (e.key === "Escape") closeResults(); }}>
          <div>
            <h2>Search for “{term}”</h2>
            <button type="button" aria-label="Close search results" onClick={closeResults}><X size={18} /></button>
          </div>
          {groups.map(group => (
            <div key={group.type}>
              <Link href={group.href} prefetch={false}>{group.title} <ArrowRight size={16} aria-hidden="true" /></Link>
              {group.rows.map(row => (
                <Link href={row.href} prefetch={false} key={row.href}>{row.title}</Link>
              ))}
            </div>
          ))}
        </section>
      )}
    </form>
  );
}

const emptySource = { categories: [], tools: [], people: [] };

export default function HomeExplorer({ market, backdrop, shortcuts, directory, panels }) {
  const [source, setSource] = useState(emptySource);
  const [active, setActive] = useState(shortcuts[0].id);
  const [resumed, setResumed] = useState(false);
  const project = shortcuts.find((item) => item.id === active) || shortcuts[0];
  const key = "youmine:home-project:" + market;

  // Keep only the chosen public topic on this device, never a search query or an account identifier.
  useEffect(() => {
    try {
      const previous = localStorage.getItem(key);
      if (shortcuts.some((item) => item.id === previous)) {
        setActive(previous);
        setResumed(true);
      }
    } catch {}
  }, [key, shortcuts]);

  function choose(id) {
    setActive(id || shortcuts[0].id);
    setResumed(false);
    try {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    } catch {}
  }

  return (
    <>
      <section aria-label="Find tools and consultants" className={styles.hero} id="find-expertise">
        {backdrop}
        <div className={styles.wrap}>
          <h1>{market === "oil_gas" ? <><em>Oil &amp; gas</em> tools and consultants.</> :
            <><em>{market === "both" ? "Industry" : "Mining"}</em> tools &amp; consultants.</>}</h1>
          <nav className={styles.paths} aria-label="Explore YouMine">
            <Link href="/vault">
              <Box aria-hidden="true" />
              <strong>Explore the Vault</strong>
              <ArrowUpRight aria-hidden="true" />
              <span>YouMine’s library of apps, maps and calculators.</span>
            </Link>
            <Link href={directoryPath(market)}>
              <UsersRound aria-hidden="true" />
              <strong>Find consultants</strong>
              <ArrowUpRight aria-hidden="true" />
              <span><SetSource.Provider value={setSource}>{directory}</SetSource.Provider></span>
            </Link>
          </nav>
          <HomeSearch source={source} shortcuts={shortcuts} market={market} onChoose={choose} />
          <div className={styles.topics} role="group" aria-label="Project shortcuts">
            {shortcuts.map(({ id, label }) => (
              <button type="button" key={id} aria-pressed={active === id} aria-controls="project-picks" onClick={() => choose(id)}>
                {active === id && <Check size={14} aria-hidden="true" />}{label}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className={styles.wrap + " " + styles.project} id="project-picks" aria-labelledby="project-title">
        <div className={styles.eyebrow}>
          {resumed ? "Continue exploring" : "For your project"}
          {resumed && <button type="button" onClick={() => choose(null)}><X size={13} aria-hidden="true" /> Forget choice</button>}
        </div>
        <div className={styles.sectionHead}>
          <h2 id="project-title" tabIndex={-1} aria-live="polite">{project.label}</h2>
          <Link href={project.href} prefetch={false}>All specialists <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
        {panels[active]}
      </section>
    </>
  );
}

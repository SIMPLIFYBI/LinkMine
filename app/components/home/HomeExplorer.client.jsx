"use client";

import Link from "next/link";
import IndustrySelect from "@/app/components/IndustrySelect.client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Box, BriefcaseBusiness, CalendarDays, Search, UsersRound, X } from "lucide-react";
import { ProjectSelection } from "./ProjectTopics.client";
import { directoryPath, homeSearchResults, homeSearchIndex, submitHomeSearch } from "@/lib/homeProjects.mjs";
import styles from "./DiscoveryHome.module.css";

const SetSource = createContext(null);

// Directory and community results can arrive independently in either order.
export function DirectorySource({ data }) {
  const setSource = useContext(SetSource);
  useEffect(() => { setSource(previous => ({ ...previous, ...data })); }, [data, setSource]);
  if (!data.categories) return null;
  const total = data.categories.reduce((sum, group) => sum + group.services.length, 0);
  if (!total) return <>Find a specialist for your project.</>;
  return <>Compare specialists across {total} services.</>;
}

function HomeSearch({ source, market, onChoose }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [submitted, setSubmitted] = useState(false);
  const field = useRef(null);
  const results = useRef(null);
  const list = useRef(null);
  const id = useId();
  const router = useRouter();
  const index = useMemo(() => homeSearchIndex(market, source.categories, source.tools, source.people, source.shortcuts, source),
    [market, source]);
  const term = query.trim();
  const { suggestions, groups, related = [] } = useMemo(() => homeSearchResults(index, term, market), [index, term, market]);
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
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setSubmitted(false);
          setSelected(-1);
        }
      }}>
      <div className={styles.search}>
        <input type="hidden" name="market" value={market} />
        <Search aria-hidden="true" size={20} />
        <input
          type="search" role="combobox" name="q" aria-label="Search YouMine for consultants, tools, jobs, talent, events and reports"
          aria-expanded={visible} aria-controls={visible ? id : undefined} aria-autocomplete="list"
          aria-activedescendant={visible && choices[selected] ? id + "-" + selected : undefined}
          placeholder="Search YouMine" autoComplete="off" maxLength={100} value={query} ref={field} required pattern=".*\S.*"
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
          {!!related.length && (
            <nav className={styles.related} aria-label="Matching community results">
              {related.map(row => (
                <Link key={row.href} href={row.href} prefetch={false}>
                  <span>{row.title}</span><small>{row.type}</small>
                </Link>
              ))}
            </nav>
          )}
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

const emptySource = { categories: [], tools: [], people: [], shortcuts: [] };

export default function HomeExplorer({ market, backdrop, directory, community, topics, spotlight }) {
  const [source, setSource] = useState(emptySource);
  const [active, setActive] = useState(null);
  const [resumed, setResumed] = useState(false);
  const key = "youmine:home-project:" + market;
  const industry = market === "oil_gas" ? "oil and gas" : market === "both" ? "mining, oil and gas" : "mining";

  // Keep only the chosen public topic on this device, never a search query or an account identifier.
  useEffect(() => {
    try {
      const previous = localStorage.getItem(key);
      if (previous) {
        setActive(previous);
        setResumed(true);
      }
    } catch {}
  }, [key]);

  function choose(id) {
    setActive(id || null);
    setResumed(false);
    try {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    } catch {}
  }

  return (
    <ProjectSelection.Provider value={{ active, choose, resumed }}>
      <section aria-labelledby="home-title" className={styles.hero} id="find-expertise">
        <div className={styles.scene}>{backdrop}</div>
        <div className={styles.industry}><IndustrySelect market={market} /></div>
        <div className={styles.wrap}>
          <h1 id="home-title">Where the resources<br />community <em>connects.</em></h1>
          <p>Find work, share tools and meet the people behind {industry} projects.</p>
          <HomeSearch source={source} market={market} onChoose={choose} />
          <div className={styles.community}>
            <SetSource.Provider value={setSource}>{community}</SetSource.Provider>
          </div>
        </div>
      </section>
      <nav className={styles.paths} aria-label="Explore YouMine">
        <div className={styles.wrap}>
          <Link href={directoryPath(market)} prefetch={false}>
            <UsersRound aria-hidden="true" />
            <strong>Find consultants</strong>
            <span><SetSource.Provider value={setSource}>{directory}</SetSource.Provider></span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href="/vault" prefetch={false}>
            <Box aria-hidden="true" />
            <strong>Explore the Vault</strong>
            <span>A library of apps, maps and calculators.</span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href="/jobs" prefetch={false}>
            <BriefcaseBusiness aria-hidden="true" />
            <strong>Jobs board</strong>
            <span>Find contract work or post a job.</span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
          <Link href="/whats-on" prefetch={false}>
            <CalendarDays aria-hidden="true" />
            <strong>Events &amp; training</strong>
            <span>Find conferences and short courses.</span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </nav>
      <div className={styles.wrap}>{topics}</div>
      {spotlight}
    </ProjectSelection.Provider>
  );
}

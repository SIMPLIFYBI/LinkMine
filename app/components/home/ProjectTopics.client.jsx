"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, Check, ChevronDown, Layers3, UsersRound, X } from "lucide-react";
import { CreatorLogo } from "@/app/marketplace/ResourceOwnerBadge.client";
import ResourceLink from "@/app/marketplace/ResourceLink.client";
import { visibleCategories } from "@/lib/homeCategories.mjs";
import styles from "./DiscoveryHome.module.css";

export const ProjectSelection = createContext(null);

const sectors = { mining: "Mining", oil_gas: "Oil & gas" };
const quantity = (n, name) => n + " " + name + (n === 1 ? "" : "s");

function listings(row) {
  return [
    row.consultants && quantity(row.consultants, "consultant"),
    row.tools && quantity(row.tools, "tool"),
    row.jobs && quantity(row.jobs, "job"),
  ].filter(Boolean).join(" · ") || "No listings yet";
}

function VaultCategories({ vault }) {
  return (
    <>
      <h3>Vault tools across both industries</h3>
      <div className={styles.categoryList}>
        {[...vault].sort((a, b) => Number(b.count > 0) - Number(a.count > 0)).map(row =>
          row.count ? (
            <Link key={row.id} href={"/vault/resources?categoryId=" + row.id} prefetch={false}>
              {row.name}<ArrowUpRight size={16} aria-hidden="true" />
              <small>{quantity(row.count, "tool")}</small>
            </Link>
          ) : <span key={row.id}>{row.name}<small>No tools yet</small></span>
        )}
      </div>
    </>
  );
}

export function ProjectTopics({ rows, vault }) {
  const { active, choose } = useContext(ProjectSelection);
  const [open, setOpen] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const toggle = useRef(null);
  const picker = useRef(null);
  const id = useId();
  const current = rows.find(row => row.id === active) || rows[0];
  const shortcuts = visibleCategories(rows.slice(0, 6), current);

  useEffect(() => {
    if (open) picker.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  function select(id, fromList) {
    choose(id);
    setOpen(false);
    if (fromList) requestAnimationFrame(() => document.getElementById("project-title")?.focus());
  }

  return (
    <div onKeyDown={event => {
      if (open && event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }}>
      <div className={styles.topics} role="group" aria-label="Project shortcuts">
        {shortcuts.map(row => (
          <button type="button" key={row.id} aria-pressed={current.id === row.id}
            aria-controls="project-picks" onClick={() => select(row.id, false)}>
            {current.id === row.id && <Check size={14} aria-hidden="true" />}{row.label}
          </button>
        ))}
      </div>
      <div className={styles.categoryPicker} ref={picker}>
        <button ref={toggle} type="button" className={styles.allCategories}
          aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? "Hide categories" : "View all categories"} <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div className={styles.categoryPanel} id={id} hidden={!open}>
          {open && <>
            <div className={styles.categoryTabs} role="group" aria-label="Category type">
              <button type="button" aria-pressed={!showVault} onClick={() => setShowVault(false)}>Projects ({rows.length})</button>
              {!!vault.length && <button type="button" aria-pressed={showVault} onClick={() => setShowVault(true)}>Vault ({vault.length})</button>}
            </div>
            <div className={styles.categoryScroll} key={String(showVault)}>
              {showVault ? <VaultCategories vault={vault} /> : Object.entries(sectors).map(([market, title]) => {
                const projects = rows.filter(row => row.market === market).sort((a, b) => a.name.localeCompare(b.name));
                if (!projects.length) return null;
                return (
                  <div key={market}>
                    <h3>{title}</h3>
                    <div className={styles.categoryList}>
                      {projects.map(row => (
                        <button key={row.id} type="button" aria-pressed={row.id === current.id}
                          aria-controls="project-picks" onClick={() => select(row.id, true)}>
                          {row.name}{row.id === current.id && <Check size={16} aria-hidden="true" />}
                          <small>{listings(row)}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>}
        </div>
      </div>
    </div>
  );
}

export function ProjectSpotlight({ rows }) {
  const { active, choose, resumed } = useContext(ProjectSelection);
  const project = rows.find(row => row.id === active) || rows[0];
  if (!project) return null;
  const remembered = resumed && project.id === active;
  return (
    <section className={styles.wrap + " " + styles.project} id="project-picks" aria-labelledby="project-title">
      <div className={styles.eyebrow}>
        {remembered ? "Continue exploring" : "For your project"} · {sectors[project.market]}
        {remembered && <button type="button" onClick={() => choose(null)}><X size={13} aria-hidden="true" /> Forget choice</button>}
      </div>
      <div className={styles.sectionHead}>
        <h2 id="project-title" tabIndex={-1} aria-live="polite">{project.name}</h2>
        {!!project.consultants && <Link href={project.href} prefetch={false}>All specialists <ArrowUpRight size={16} aria-hidden="true" /></Link>}
      </div>
      <div className={styles.grid}>
        {project.cards.map(({ href, type, title, detail, logo }) => {
          const Card = type === "Vault tool" ? ResourceLink : Link;
          const Icon = type === "Vault tool" ? Layers3 : type === "Hiring guide" ? BookOpen : UsersRound;
          return (
            <Card key={href} className={styles.pick} href={href} prefetch={false}>
              <span className={styles.cardLabel}>
                {type === "Consultant" ? (
                  <span className={styles.logo}>
                    <CreatorLogo url={logo} alt="" className={styles.logoImage} fallback={title?.[0]} />
                  </span>
                ) : <span className={styles.symbol}><Icon aria-hidden="true" size={19} /></span>}
                {type}<ArrowUpRight size={18} aria-hidden="true" />
              </span>
              <span className={styles.cardText}>
                <strong>{title}</strong>
                {detail && <span>{detail}</span>}
              </span>
            </Card>
          );
        })}
      </div>
      {project.job && (
        <Link className={styles.job} href={project.job.href} prefetch={false}>
          <BriefcaseBusiness size={16} aria-hidden="true" /> Related job · {project.job.title} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

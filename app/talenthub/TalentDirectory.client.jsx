"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, BriefcaseBusiness, ChevronDown, ChevronLeft,
  ChevronRight, MapPin, RotateCw, Search, SearchX, ShieldCheck, X } from "lucide-react";
import { TALENT_SIGNUP } from "@/lib/talentLinks.mjs";
import { filterTalent } from "@/lib/talentDirectory.mjs";
import TalentAvatar from "./TalentAvatar.client";
import WorkerFavouriteButton from "./WorkerFavouriteButton.client";
import TalentDialog from "./TalentDialog.client";
import styles from "./talent.module.css";

const identities = [
  ["Copper Dingo", "dingo", "#74c8ce"],
  ["Cobalt Wolf", "wolf", "#bbadf6"],
  ["Amber Hawk", "hawk", "#eab780"],
  ["Opal Owl", "owl", "#98c1e2"],
  ["Flint Badger", "badger", "#8ad4bc"],
  ["Jasper Eagle", "eagle", "#d99e83"],
];

function AliasDemo() {
  const [index, setIndex] = useState(0);
  const [alias, animal, tint] = identities[index];
  return (
    <div className={styles.demo}>
      <div className={styles.orbit} aria-hidden="true">
        {[2, 1, 0].map((offset) => {
          const [, name, colour] = identities[(index + offset) % identities.length];
          return (
            <div key={name} data-layer={offset} style={{ backgroundColor: colour }}>
              <Image src={"/talent-avatars/" + name + ".png"} width={offset ? 76 : 180}
                height={offset ? 76 : 180} priority={!offset && animal === "dingo"} alt="" />
            </div>
          );
        })}
      </div>
      <button type="button" className={styles.shuffle} onClick={() => setIndex((index + 1) % identities.length)}
        aria-label={"Try another sample alias. Current alias is " + alias} title="Try another sample alias">
        <span aria-live="polite">{alias}</span>
        <RotateCw size={16} color={tint} aria-hidden="true" />
      </button>
    </div>
  );
}

function CreateProfile({ signedIn, onCreate, hasProfile }) {
  if (signedIn) {
    return (
      <button type="button" onClick={onCreate} className={styles.primary}>
        {hasProfile ? "Edit my profile" : "Create my profile"} <ArrowRight size={17} aria-hidden="true" />
      </button>
    );
  }
  return (
    <Link href={TALENT_SIGNUP} className={styles.primary}>
      Create my profile <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

export function TalentIntro({ signedIn, onCreate, hasProfile }) {
  return (
    <header className={styles.hero}>
      <svg className={styles.contours} viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <path id="hub-contour" d="M-150 410 C120 258 185 477 320 223 S543 192 624 55 S850 -150 1050 20" />
        </defs>
        {Array.from({ length: 26 }, (_, index) => (
          <use key={index} href="#hub-contour" transform={"translate(" + (index * 14 - 190) + " " + (index * 8 - 95) + ")"} />
        ))}
      </svg>
      <div className={styles.heroInner}>
        <div className={styles.headline}>
          <p className={styles.kicker}>Mining · Oil &amp; gas</p>
          <h1>Talent Hub<span aria-hidden="true">.</span></h1>
        </div>
        <AliasDemo />
        <div className={styles.pitch}>
          <p>Find people by skill and location, or share your experience under an alias. You choose which employers to connect with.</p>
          <div className={styles.actions}>
            <CreateProfile signedIn={signedIn} onCreate={onCreate} hasProfile={hasProfile} />
            <a className={styles.secondary} href="#how-it-works">How it works <ArrowDown size={15} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </header>
  );
}

function Avatar({ worker, size }) {
  return <TalentAvatar animal={worker.aliasAnimal} descriptor={worker.aliasDescriptor} alias={worker.displayName}
    background={worker.originalExample && worker.avatarBackground === "sage" ? undefined : worker.avatarBackground} size={size} />;
}

function role(worker) {
  return worker.experiences[0]?.roleTitle || worker.roles[0]?.name || worker.headline || worker.displayName;
}

function WorkerCard({ worker, onOpen, favourite, preview = false }) {
  const title = role(worker);
  const description = title === worker.headline ? worker.bioPreview : worker.headline || worker.bioPreview;
  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <Avatar worker={worker} size="sm" />
        <div className={styles.byline}>
          <strong>{worker.displayName}</strong>
          {worker.location && <span><MapPin size={14} aria-hidden="true" />{worker.location}</span>}
        </div>
        {worker.isExample && <span className={styles.example}>Example</span>}
        {favourite}
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      <div className={styles.cardFooter}>
        {worker.isExample ? (
          <span><BriefcaseBusiness size={15} aria-hidden="true" />
            {worker.experiences.length ? worker.experiences.length + (worker.experiences.length === 1 ? " role" : " roles") : "Profile summary"}
          </span>
        ) : <span>{worker.availability?.label || worker.opportunityStatus}</span>}
        <button type="button" onClick={onOpen} aria-haspopup={preview ? undefined : "dialog"}
          aria-label={"View " + (worker.isExample ? "example" : "profile") + " for " + worker.displayName + ", " + title}>
          {worker.isExample ? "Preview" : "View profile"} <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function WorkerDetails({ worker, preview, onClose, navigation, children }) {
  const title = role(worker);
  const [showCard, setShowCard] = useState(false);
  return (
    <TalentDialog onClose={onClose} title={preview ? "Your profile preview" : worker.isExample ? "Example profile" : "Talent profile"}>
      {preview && (
        <div className={styles.previewMode}>
          <button type="button" aria-pressed={!showCard} onClick={() => setShowCard(false)}>Profile</button>
          <button type="button" aria-pressed={showCard} onClick={() => setShowCard(true)}>Directory card</button>
        </div>
      )}
      {showCard ? (
        <div className={styles.cardPreview}>
          <WorkerCard worker={worker} preview onOpen={() => setShowCard(false)} />
        </div>
      ) : (
        <ProfileContent worker={worker} title={title} preview={preview} />
      )}
      {children}
      {navigation}
    </TalentDialog>
  );
}

function ProfileContent({ worker, title, preview }) {
  return (
    <>
      <div className={styles.detailTop}>
        <Avatar worker={worker} size="md" />
        <div>
          <h2>{title}</h2>
          <p>{[worker.displayName, worker.location].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {worker.isExample && !preview && (
        <p className={styles.exampleNote}><ShieldCheck size={19} aria-hidden="true" />
          This fictional profile shows what you can share. It can’t receive requests.</p>
      )}
      <div className={styles.details}>
        {worker.headline && worker.headline !== title && <p>{worker.headline}</p>}
        {worker.bioPreview && worker.bioPreview !== worker.headline && <p>{worker.bioPreview}</p>}
        <dl>
          {[
            ["Opportunity status", worker.opportunityStatus],
            ["Availability", worker.availability?.label],
            ["Working rights", worker.workingRights],
          ].map(([term, value]) => value && <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
        </dl>
        {worker.roles.length > 0 && (
          <section>
            <h3>Specialisations</h3>
            <ul>{worker.roles.map((item) => <li key={item.slug || item.name}>{item.name}</li>)}</ul>
          </section>
        )}
        {worker.experiences.length > 0 && (
          <section>
            <h3>Recent experience</h3>
            {worker.experiences.map((job, index) => (
              <div key={index} className={styles.job}>
                <h4>{job.roleTitle}</h4>
                <span>{[job.company, job.dateRange].filter(Boolean).join(" · ")}</span>
                {job.description && <p>{job.description}</p>}
              </div>
            ))}
          </section>
        )}
      </div>
    </>
  );
}

const PAGE_SIZE = 6;

export default function TalentDirectory({ workers, savedOnly, userId, ownId, savedIds, onFavourite, onCreate,
  hasProfile, directoryError, admin, renderRequest }) {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const gridRef = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [onlyMembers, setOnlyMembers] = useState(false);

  const locations = Array.from(new Set(workers.map((worker) => worker.location).filter(Boolean))).sort();
  const members = workers.filter((worker) => !worker.isExample);
  const mixed = members.length > 0 && members.length < workers.length;
  const results = filterTalent(mixed && onlyMembers ? members : workers, query, location);
  const selectedIndex = results.findIndex((worker) => worker.id === selectedId);
  const selected = results[selectedIndex];

  function showMore() {
    setLimit(limit + PAGE_SIZE);
    requestAnimationFrame(() => {
      gridRef.current?.children[limit]?.querySelector('button[aria-haspopup="dialog"]')?.focus({ preventScroll: true });
    });
  }

  function select(id) {
    setConnecting(false);
    setSelectedId(id);
  }

  function reset() {
    setQuery("");
    setLocation("");
    setOnlyMembers(false);
    setLimit(PAGE_SIZE);
  }

  function favourite(worker) {
    if (!userId || !savedIds || worker.id === ownId || (worker.isExample && !savedIds.includes(worker.id))) return null;
    return <WorkerFavouriteButton worker={worker} saved={savedIds.includes(worker.id)} onChange={onFavourite} />;
  }

  if (directoryError || (savedOnly && !savedIds)) {
    return (
      <div className={styles.empty} role="alert">
        <h2>We couldn’t load {savedOnly ? "your favourites" : "profiles"}</h2>
        <a href="/talenthub" className={styles.secondary}>Reload Talent Hub</a>
      </div>
    );
  }

  return (
    <section className={styles.directory} aria-labelledby="profiles-heading">
      <div className={styles.searchRow}>
        <h2 id="profiles-heading">{savedOnly ? "Favourites" : "Explore profiles"}</h2>
        {workers.length > 0 && (
          <div className={styles.filters} role="search" aria-label="Talent profiles">
            <div className={styles.filter}>
              <Search size={18} aria-hidden="true" />
              <input type="search" placeholder="Role, skill or alias" aria-label="Search by role, skill or alias"
                value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }} />
              {query && <button type="button" onClick={() => { setQuery(""); setLimit(PAGE_SIZE); }}
                aria-label="Clear search"><X size={16} aria-hidden="true" /></button>}
            </div>
            <div className={styles.filter}>
              <MapPin size={17} aria-hidden="true" />
              <select aria-label="Location" value={location} onChange={(event) => { setLocation(event.target.value); setLimit(PAGE_SIZE); }}>
                <option value="">Anywhere</option>
                {locations.map((place) => <option key={place} value={place}>{place}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
          </div>
        )}
      </div>
      <div data-nosnippet="">
        {workers.length > 0 && (
          <div className={styles.summary}>
            <span role="status">{results.length} {!members.length ? "example " : ""}{results.length === 1 ? "profile" : "profiles"}
              {!members.length && !query && !location && " · See how your experience could look."}
            </span>
            {mixed && (
              <label><input type="checkbox" checked={onlyMembers} onChange={(event) => {
                setOnlyMembers(event.target.checked);
                setLimit(PAGE_SIZE);
              }} /> Members only</label>
            )}
            {(query || location) && <button type="button" onClick={reset}>Reset filters</button>}
          </div>
        )}
        {results.length ? (
          <>
            <div className={styles.grid} ref={gridRef}>
              {results.slice(0, limit).map((worker) => (
                <WorkerCard key={worker.id} worker={worker} favourite={favourite(worker)} onOpen={() => select(worker.id)} />
              ))}
            </div>
            {results.length > limit && (
              <button type="button" className={styles.more} onClick={showMore}>
                Show more profiles <ChevronDown size={17} aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <div className={styles.empty}>
            <SearchX size={28} aria-hidden="true" />
            <h3>{workers.length ? "No matching profiles" : savedOnly ? "No favourites yet" : "No public profiles yet"}</h3>
            {workers.length ? (
              <button type="button" className={styles.secondary} onClick={reset}>Clear all filters</button>
            ) : savedOnly ? <p>Use the star on a member’s profile to save it here.</p>
              : <CreateProfile signedIn={!!userId} onCreate={onCreate} hasProfile={hasProfile} />}
          </div>
        )}
        {selected && (
          <WorkerDetails key={selected.id} worker={selected} onClose={() => select(null)}
            navigation={!connecting && results.length > 1 && (
              <nav aria-label="Browse profiles" className={styles.pager}>
                <button type="button" aria-label="Previous profile" className={styles.iconButton}
                  onClick={() => select(results[(selectedIndex + results.length - 1) % results.length].id)}>
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                {selectedIndex + 1} of {results.length}
                <button type="button" aria-label="Next profile" className={styles.iconButton}
                  onClick={() => select(results[(selectedIndex + 1) % results.length].id)}>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </nav>
            )}>
            <div className={styles.detailActions}>
              {admin && selected.id !== ownId && (
                <button type="button" className={styles.secondary} disabled={admin.loading}
                  onClick={() => admin.edit(selected.id)}>{admin.loading ? "Loading…" : "Edit profile"}</button>
              )}
              {selected.isExample || selected.id === ownId ? (
                <CreateProfile signedIn={!!userId} hasProfile={hasProfile} onCreate={onCreate} />
              ) : userId ? (
                <>
                  {favourite(selected)}
                  {!connecting && <button className={styles.primary} type="button" onClick={() => setConnecting(true)}>Request to connect</button>}
                </>
              ) : <Link className={styles.primary} href="/login?redirect=%2Ftalenthub">Sign in to connect</Link>}
            </div>
            {admin?.error && <p role="alert">{admin.error}</p>}
            {connecting && userId && selected.id !== ownId && !selected.isExample && renderRequest(selected)}
          </WorkerDetails>
        )}
      </div>
    </section>
  );
}

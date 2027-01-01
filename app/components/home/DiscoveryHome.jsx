import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, ChartNoAxesCombined, CirclePlay,
  Compass, GraduationCap, HardHat, Layers3, MapPinned, Pickaxe, Route, Ruler, ShieldCheck, Truck, UsersRound,
} from "lucide-react";
import { getHomeConsultants, getHomeToolPool, getHomeTools, getApprovedToolsBySlugs, getProjectConsultants, getHomeDirectory } from "@/lib/homeDiscovery";
import { homeWeek } from "@/lib/homeWeeklyRotation.mjs";
import { directoryPath, homeProjects, matchesProject } from "@/lib/homeProjects.mjs";
import { CreatorLogo } from "@/app/marketplace/ResourceOwnerBadge.client";
import ResourceLink from "@/app/marketplace/ResourceLink.client";
import { RESOURCE_FORMAT_LABELS, ResourceFormatGlyph } from "@/app/marketplace/ResourceFormat";
import AddProfileSmartCTA from "../consultants/AddProfileSmartCTA.client";
import WelcomeAccountModal from "../WelcomeAccountModal.client";
import HomeExplorer, { DirectorySource } from "./HomeExplorer.client";
import HomeIntelligence from "./HomeIntelligence";
import HomeOpportunities, { getHomeJobs } from "./HomeOpportunities";
import OpportunityAccountLink from "./OpportunityAccountLink.client";
import ToolPreview from "./ToolPreview.client";
import styles from "./DiscoveryHome.module.css";

function Skeleton({ large = false }) {
  return (
    <div aria-hidden="true" className={styles.grid}>
      {[0, 1, 2].map((n) => <div key={n} className={large ? styles.largePlaceholder : styles.placeholder} />)}
    </div>
  );
}

function PersonLogo({ person }) {
  return (
    <span className={styles.logo}>
      <CreatorLogo url={person.logoUrl} alt="" className={styles.logoImage} fallback={person.display_name?.[0]} />
    </span>
  );
}

function projectCards(project, people, tools) {
  const specialists = people.map((person) => ({
    title: person.display_name, detail: person.headline || person.location,
    person, type: "Consultant", href: person.path,
  }));
  const picks = (project.tools || []).map((slug) => tools.find((t) => t.slug === slug)).filter(Boolean).map((tool) => ({
    title: tool.title, detail: tool.summary, type: "Vault tool", href: "/vault/" + tool.id, Icon: Layers3,
  }));
  const [slug, title, detail] = project.guide || [];
  const guide = slug && { title, detail, type: "Hiring guide", href: "/landing/" + slug, Icon: BookOpen };
  const directory = {
    title: "Browse " + project.label.toLowerCase() + " specialists", detail: "Compare services, locations and experience.",
    type: "Directory", href: directoryPath(project.market, project), Icon: UsersRound,
  };
  return [picks[0], specialists[0] || directory, guide, specialists[1], picks[1]].filter(Boolean).slice(0, 3);
}

async function ProjectCards({ project, consultants, tools, jobs }) {
  const [people, toolkit, openings] = await Promise.all([consultants, tools, jobs]);
  const cards = projectCards(project, people, toolkit);
  const job = openings.find((row) => matchesProject(row, project));
  return (
    <>
      <div className={styles.grid}>
        {cards.map(({ href, type, title, detail, person, Icon }) => {
          const Card = type === "Vault tool" ? ResourceLink : Link;
          return (
            <Card key={href} className={styles.pick} href={href} prefetch={false}>
              <span className={styles.cardLabel}>
                {person ? <PersonLogo person={person} /> : <span className={styles.symbol}><Icon aria-hidden="true" size={19} /></span>}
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
      {job && (
        <Link className={styles.job} href={"/jobs/" + job.id} prefetch={false}>
          <BriefcaseBusiness size={16} aria-hidden="true" /> Related job · {job.title} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )}
    </>
  );
}

async function SearchSource({ directory, people, tools }) {
  const [categories, featured, curated] = await Promise.all([directory, people, tools]);
  return <DirectorySource data={{
    categories,
    people: featured.map(({ display_name, path, headline }) => ({ display_name, path, headline })),
    tools: curated.map(({ title, id, category, format, summary }) => ({ title, id, category, format, summary: summary?.slice(0, 200) })),
  }} />;
}

async function FeaturedPeople({ market, people }) {
  const rows = await people;
  if (!rows.length) return null;
  return (
    <section aria-labelledby="home-people">
      <div className={styles.sectionHead}>
        <h2 id="home-people">Featured consultants</h2>
        <Link href={directoryPath(market)}>Directory <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className={styles.grid}>
        {rows.map((row) => (
          <Link key={row.id} href={row.path} prefetch={false} className={styles.person}>
            <PersonLogo person={row} />
            <span className={styles.cardText}>
              <strong>{row.display_name}</strong>
              {row.headline && <span>{row.headline}</span>}
              {row.location && <small>{row.location}</small>}
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

const topicIcons = {
  "Mine planning": Ruler, "Mine operations": Pickaxe, "Exploration": Compass, "Geology": Layers3,
  "Field operations": HardHat, "Fleet management": Truck, "Mapping": MapPinned, "Training": GraduationCap,
  "Drilling": Route, "Health & safety": ShieldCheck, "Market analysis": ChartNoAxesCombined,
};

function ToolArtwork({ tool }) {
  const Icon = topicIcons[tool.category];
  return (
    <div className={styles.art}>
      {Icon ? <Icon className={styles.glyph} strokeWidth={1.4} aria-hidden="true" /> :
        <ResourceFormatGlyph format={tool.format} className={styles.glyph} />}
      {tool.previewUrl && <ToolPreview url={tool.previewUrl} />}
      <span>{RESOURCE_FORMAT_LABELS[tool.format] || "Tool"}</span>
    </div>
  );
}

async function FeaturedTools({ tools }) {
  const rows = await tools;
  if (!rows.length) return null;
  return (
    <section aria-labelledby="home-tools">
      <div className={styles.sectionHead}>
        <h2 id="home-tools">Tools from the Vault</h2>
        <Link href="/vault">All tools <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className={styles.grid}>
        {rows.map((tool) => (
          <ResourceLink key={tool.id} className={styles.tool} href={"/vault/" + tool.id}>
            <ToolArtwork tool={tool} />
            <span className={styles.cardText}>
              {tool.category && <small>{tool.category}</small>}
              <strong>{tool.title}</strong>
              <span>{tool.summary}</span>
            </span>
          </ResourceLink>
        ))}
      </div>
    </section>
  );
}

export default function DiscoveryHome({ market, heroImage }) {
  const week = homeWeek();
  const projects = homeProjects(market);
  const shortcuts = projects.map(({ id, label, ...p }) => ({ id, label, href: directoryPath(p.market, p) }));
  const people = getHomeConsultants(market, week);
  const directory = getHomeDirectory(market);
  const pool = getHomeToolPool(market);
  const tools = getHomeTools(market, week, pool);
  const curated = pool.then(async (rows) => {
    const missing = projects.flatMap((item) => item.tools || []).filter((slug) => !rows.some((row) => row.slug === slug));
    return missing.length ? [...rows, ...await getApprovedToolsBySlugs(missing)] : rows;
  });
  const jobs = getHomeJobs(market);
  const panels = Object.fromEntries(projects.map((project) => [
    project.id,
    <Suspense key={project.id} fallback={<Skeleton />}>
      <ProjectCards project={project} consultants={getProjectConsultants(project.market, project, week)} tools={curated} jobs={jobs} />
    </Suspense>,
  ]));
  return (
    <div className={styles.home} data-market={market}>
      <WelcomeAccountModal />
      <HomeExplorer
        key={market}
        market={market}
        shortcuts={shortcuts}
        panels={panels}
        backdrop={market === "oil_gas" ? <div className={styles.contours} aria-hidden="true" /> :
          <Image alt="" src={heroImage} fill priority sizes="100vw" className={styles.photo} />}
        directory={
          <Suspense fallback="Compare specialists by service and location.">
            <SearchSource directory={directory} people={people} tools={curated} />
          </Suspense>
        }
      />
      <div className={styles.wrap + " " + styles.feed}>
        <Suspense fallback={<Skeleton large />}><FeaturedTools tools={tools} /></Suspense>
        <Suspense fallback={<Skeleton />}><FeaturedPeople market={market} people={people} /></Suspense>
        <HomeIntelligence market={market} />
        <Suspense fallback={<Skeleton />}><HomeOpportunities market={market} /></Suspense>
        <section className={styles.join}>
          <h2>Share your work on YouMine</h2>
          <Link href="/about#watch-youmine"><CirclePlay size={17} aria-hidden="true" /> Watch the overview</Link>
          <div className={styles.contribute}>
            <OpportunityAccountLink href="/vault/submit" prefetch={false}>List a tool <ArrowRight size={16} aria-hidden="true" /></OpportunityAccountLink>
            <AddProfileSmartCTA />
          </div>
        </section>
      </div>
    </div>
  );
}

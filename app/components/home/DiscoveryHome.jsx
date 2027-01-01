import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesCombined, CirclePlay, Compass, GraduationCap,
  HardHat, Layers3, MapPinned, Pickaxe, Route, Ruler, ShieldCheck, Truck,
} from "lucide-react";
import {
  featuredHomeDate, getHomeConsultants, getHomeToolPool, getHomeTools,
  getProjectPeople, getVaultCategories, getHomeDirectory,
} from "@/lib/homeDiscovery";
import { homeWeek } from "@/lib/homeWeeklyRotation.mjs";
import { directoryPath, homeProjects } from "@/lib/homeProjects.mjs";
import { buildHomeCategories } from "@/lib/homeCategories.mjs";
import { CreatorLogo } from "@/app/marketplace/ResourceOwnerBadge.client";
import ResourceLink from "@/app/marketplace/ResourceLink.client";
import { RESOURCE_FORMAT_LABELS, ResourceFormatGlyph } from "@/app/marketplace/ResourceFormat";
import AddProfileSmartCTA from "../consultants/AddProfileSmartCTA.client";
import WelcomeAccountModal from "../WelcomeAccountModal.client";
import HomeExplorer, { DirectorySource } from "./HomeExplorer.client";
import { ProjectTopics, ProjectSpotlight } from "./ProjectTopics.client";
import { toolTopic } from "@/lib/homeToolTopics.mjs";
import HomeIntelligence from "./HomeIntelligence";
import HomeOpportunities, { getHomeDates, getHomeJobs, homeDateFormatter } from "./HomeOpportunities";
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

async function SearchSource({ market, directory, people, tools }) {
  const [categories, featured, curated] = await Promise.all([directory, people, tools]);
  return <DirectorySource data={{
    categories,
    shortcuts: homeProjects(market, categories).map(({ id, label }) => ({ id, label })),
    people: featured.map(({ display_name, path, headline }) => ({ display_name, path, headline })),
    tools: curated.slice(0, 36).map(({ title, id, category, format, summary, slug }) => ({
      title, id, category, format, summary: summary?.slice(0, 200), topic: toolTopic(slug),
    })),
  }} />;
}

// Share the opportunity panels' public feeds. Keep search usable while they stream in.
async function CommunitySource({ market }) {
  const [jobs, dates] = await Promise.all([getHomeJobs(market), getHomeDates()]);
  const next = featuredHomeDate(dates, market);
  return (
    <>
      <DirectorySource data={{
        jobs: jobs.slice(0, 30).map(({ id, title, company, location }) => ({ id, title, company, location })),
        dates: dates.map(({ title, type, detail, href }) => ({ title, type, detail, href })),
      }} />
      {next ? (
        <Link href={next.href} prefetch={false} className={styles.comingUp}>
          <CalendarDays size={16} aria-hidden="true" />
          <time dateTime={next.date}>{homeDateFormatter(next.timezone, false).format(new Date(next.date))}</time>
          <span>{next.title}</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      ) : (
        <Link href="/about#watch-youmine" prefetch={false} className={styles.comingUp}>
          <CirclePlay size={17} aria-hidden="true" /> Watch the YouMine overview
        </Link>
      )}
    </>
  );
}

async function CategoryPicker({ projects, vault, allTools }) {
  const [rows, categories, resources] = await Promise.all([projects, vault, allTools]);
  const counts = new Map();
  for (const tool of resources) counts.set(tool.categoryId, (counts.get(tool.categoryId) || 0) + 1);
  return <ProjectTopics
    rows={rows.map(({ cards, job, ...item }) => item)}
    vault={categories.map(item => ({ ...item, count: counts.get(item.id) || 0 }))}
  />;
}

async function Spotlight({ projects }) {
  return <ProjectSpotlight rows={await projects} />;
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
  const Icon = topicIcons[toolTopic(tool.slug)] || topicIcons[tool.category];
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

export default function DiscoveryHome({ market }) {
  const heroImage = market === "oil_gas" ? "/Pictures/community-oil-gas.webp" : "/Pictures/community-mining.webp";
  const week = homeWeek();
  const people = getHomeConsultants(market, week);
  const directory = getHomeDirectory(market);
  const allTools = getHomeToolPool("both");
  const pool = getHomeToolPool(market, allTools);
  const tools = getHomeTools(market, week, pool);
  const vault = getVaultCategories();
  const projects = Promise.all([directory, getProjectPeople(), pool, getHomeJobs(market)])
    .then(([groups, profiles, resources, openings]) => buildHomeCategories({
      market, directory: groups, people: profiles, tools: resources, jobs: openings, week,
    }));
  return (
    <div className={styles.home} data-market={market}>
      <WelcomeAccountModal />
      <HomeExplorer
        key={market}
        market={market}
        topics={
          <Suspense fallback={<div className={styles.topicPlaceholder} aria-hidden="true" />}>
            <CategoryPicker projects={projects} vault={vault} allTools={allTools} />
          </Suspense>
        }
        spotlight={
          <Suspense fallback={<div className={styles.wrap + " " + styles.project}><Skeleton /></div>}>
            <Spotlight projects={projects} />
          </Suspense>
        }
        backdrop={<Image alt="" src={heroImage} fill priority sizes="(max-width: 680px) 175vw, 100vw" className={styles.photo} />}
        directory={
          <Suspense fallback="Find a specialist for your project.">
            <SearchSource market={market} directory={directory} people={people} tools={pool} />
          </Suspense>
        }
        community={<Suspense fallback={null}><CommunitySource market={market} /></Suspense>}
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

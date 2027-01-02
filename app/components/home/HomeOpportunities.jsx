import Link from "next/link";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, ContactRound, GraduationCap, Plus } from "lucide-react";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { loadHomeJobs, queryHomeDates, upcomingDates } from "@/lib/homeOpportunities.mjs";
import { perthToday } from "@/lib/jobAvailability.mjs";
import OpportunityAccountLink from "./OpportunityAccountLink.client";
import styles from "./HomeOpportunities.module.css";

// Cache each public feed separately. A failed source can recover on the next request.
const cachedFeed = unstable_cache(async (source, market) => {
  const sb = supabasePublicServer();
  if (source === "jobs") return loadHomeJobs(sb, market, new Date());
  const { data, error } = await queryHomeDates(sb, source, new Date());
  if (error) throw error;
  return data || [];
}, ["home-opportunities-v2"], { revalidate: 300 });

async function loadFeed(source, market) {
  try {
    return await cachedFeed(source, market);
  } catch (error) {
    console.error(`Home ${source} load failed`, error?.message);
    return [];
  }
}

export const getHomeJobs = cache(async (market) => {
  const rows = await loadFeed("jobs", market);
  const today = perthToday();
  return rows.filter((job) => job.close_date >= today);
});

export const getHomeDates = cache(async () => {
  const [events, sessions] = await Promise.all([loadFeed("events"), loadFeed("training")]);
  return upcomingDates(events, sessions, new Date());
});

export function homeDateFormatter(timezone, withYear = true) {
  const options = { month: "short", day: "numeric", year: withYear ? "numeric" : undefined };
  try {
    return new Intl.DateTimeFormat("en-AU", { ...options, timeZone: timezone || "UTC" });
  } catch {
    return new Intl.DateTimeFormat("en-AU", { ...options, timeZone: "UTC" });
  }
}

function DateBadge({ date, timezone }) {
  const value = new Date(date);
  const formatter = homeDateFormatter(timezone);
  const parts = Object.fromEntries(formatter.formatToParts(value).map(({ type, value }) => [type, value]));
  return (
    <time className={styles.badge} dateTime={date} aria-label={formatter.format(value)}>
      <span>{parts.month}</span>
      <strong>{parts.day}</strong>
    </time>
  );
}

function Panel({ title, href, action, items }) {
  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h2>{title}</h2>
        <Link href={href} className={styles.action}>
          {action}<ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ul>
        {items.slice(0, 2).map(({ href, title, detail, Icon, date, timezone, RowLink = Link }) => (
          <li key={href}>
            <RowLink href={href} className={styles.row} prefetch={false}>
              {date ? <DateBadge date={date} timezone={timezone} /> : (
                <span className={styles.badge}><Icon size={20} strokeWidth={1.7} aria-hidden="true" /></span>
              )}
              <span className={styles.copy}>
                <span className={styles.title}>{title}</span>
                <span className={styles.detail}>{detail}</span>
              </span>
              <ArrowUpRight className={styles.arrow} size={17} aria-hidden="true" />
            </RowLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function HomeOpportunities({ market }) {
  const [jobs, dates] = await Promise.all([getHomeJobs(market), getHomeDates()]);
  const openings = jobs.slice(0, 1).map((job) => ({
    title: job.title,
    href: `/jobs/${job.id}`,
    detail: [job.company, job.location, `Closes ${new Date(job.close_date).toLocaleDateString("en-AU", {
      day: "numeric", month: "short", timeZone: "UTC",
    })}`].filter(Boolean).join(" · "),
    Icon: BriefcaseBusiness,
  }));
  const oil = market === "oil_gas";

  return (
    <div className={styles.grid}>
      <Panel title="Jobs & talent" href="/jobs" action="Jobs board" items={[
        ...openings,
        { title: "Talent Hub", detail: "Browse candidates or create your own profile", href: "/talenthub", Icon: ContactRound },
        { title: "Post a job", detail: "Invite specialists or publish an open brief", href: "/jobs?tab=my-jobs", Icon: Plus, RowLink: OpportunityAccountLink },
      ]} />
      <Panel title="Events & training" href="/whats-on" action="Calendar" items={[
        ...dates,
        { title: "Find a training provider", detail: "Search the full directory for trainers", href: "/consultants?market=both&q=training", Icon: GraduationCap },
        {
          title: oil ? "Asset integrity guide" : "Mine planning guide",
          detail: oil ? "Inspection, reliability and shutdown planning" : "Mine design, scheduling and study reviews",
          href: oil ? "/landing/asset-integrity-consultants-australia" : "/landing/mine-engineering-planning-consultants-australia",
          Icon: BookOpen,
        },
      ]} />
    </div>
  );
}

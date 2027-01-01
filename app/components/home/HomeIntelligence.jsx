import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { homeWeek } from "@/lib/homeWeeklyRotation.mjs";
import { REPORT_SOURCES, getReport, reportPath } from "@/lib/intelligence/reports";
import WeeklyChart from "./WeeklyChart.client";
import { weeklyChart } from "./weeklyChart.mjs";
import styles from "./HomeIntelligence.module.css";

export default function HomeIntelligence({ market }) {
  const chart = weeklyChart(market, homeWeek());
  const report = getReport(chart.report);
  const source = REPORT_SOURCES[chart.source];
  const related = getReport(chart.map ? "australia-qatar-gas" : "bauxite-to-aluminium");

  return (
    <section className={styles.section} aria-labelledby="weekly-chart-title">
      <div className={styles.header}>
        <h2 id="weekly-chart-title">Chart of the Week</h2>
        <Link href="/intelligence">YouMine Intelligence <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className={styles.feature}>
        <div className={styles.story}>
          <p className={styles.kicker}>{chart.commodity} · {chart.country}</p>
          <h3>{chart.title}</h3>
          <p className={styles.detail}>{chart.detail}</p>
        </div>
        <figure className={styles.figure}>
          <WeeklyChart
            key={chart.title}
            label={chart.metric}
            start={chart.start}
            values={chart.values}
            energy={Boolean(chart.map)}
          />
          <figcaption>
            {chart.method}. {chart.map ? source.name : source.attribution}.
          </figcaption>
        </figure>
        <div className={styles.actions}>
          <Link href={chart.href}>{chart.map ? "Explore the map" : "Compare countries"} <ArrowUpRight size={15} aria-hidden="true" /></Link>
          {report?.publishedAt && <a href={reportPath(report.slug)} title={report.title}>Read report</a>}
        </div>
      </div>
      <nav className={styles.more} aria-label="More analysis">
        {related?.publishedAt && <a href={reportPath(related.slug)}>{related.title} <ArrowUpRight size={15} aria-hidden="true" /></a>}
        <Link href="/intelligence/reports">All reports <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </nav>
    </section>
  );
}

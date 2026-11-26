import Link from "next/link";
import { getPublishedSourceCoverage, getPublishedSources } from "@/lib/intelligence/published";
import { REPORTS, REPORT_SOURCES } from "@/lib/intelligence/reports";
import { intelligenceMetadata } from "@/lib/intelligence/seo";
import SourceExplorer from "./SourceExplorer.client";
import styles from "./sources.module.css";

export const dynamic = "force-dynamic";
export const metadata = intelligenceMetadata(
  "/intelligence/sources",
  "Mining and Energy Data Sources | YouMine Intelligence",
  "Trace mining and energy reports to their datasets, publishers and licences. Explore how YouMine Intelligence connects and attributes the data.",
);

export default async function SourcesPage({ searchParams }) {
  const { report } = await searchParams;
  const [catalogueResult, coverageResult] = await Promise.allSettled([getPublishedSources(), getPublishedSourceCoverage()]);
  const catalogue = catalogueResult.status === "fulfilled" ? catalogueResult.value : null;
  const coverage = coverageResult.status === "fulfilled" ? coverageResult.value : null;
  if (catalogue === null) console.error("Intelligence source catalogue unavailable", catalogueResult.reason);
  if (coverage === null) console.error("Intelligence source coverage unavailable", coverageResult.reason);
  const sources = { ...REPORT_SOURCES };
  for (const row of catalogue || []) {
    const registered = sources[row.source_code];
    sources[row.source_code] = {
      name: row.name || registered?.name,
      publisher: row.publisher,
      licence: row.licence_name || registered?.licence,
      licenceUrl: row.licence_url,
      attribution: row.attribution_text || registered?.attribution,
    };
  }

  const reports = REPORTS.filter((item) => item.publishedAt || item.slug === report)
    .map(({ slug, title, sources: codes }) => ({ slug, title, codes }));
  const activeReport = reports.find(({ slug }) => slug === report);

  return (
    <main className={`yi-wrap yi-wrap--wide ${styles.page}`}>
      <h1 className="yi-title">Source explorer</h1>
      <p className="yi-lede">See how the Intelligence database fits together, or choose a report to inspect the datasets it credits.</p>
      <Link className="yi-btn yi-btn--primary" href="/intelligence/sources/schema" prefetch={false}>Open full database map</Link>
      <SourceExplorer
        key={activeReport?.slug || "database"}
        reports={reports}
        initialReport={activeReport?.slug || ""}
        sources={sources}
        coverage={coverage}
        catalogueAvailable={catalogue !== null}
      />
    </main>
  );
}

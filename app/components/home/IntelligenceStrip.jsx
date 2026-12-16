import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { REPORTS, reportPath } from "@/lib/intelligence/reports";

const FEATURED_REPORTS = ["bauxite-to-aluminium", "australia-qatar-gas", "the-handover"];

export default function IntelligenceStrip() {
  const reports = FEATURED_REPORTS.map((slug) => REPORTS.find((report) => report.slug === slug && report.publishedAt)).filter(Boolean);

  return (
    <section aria-labelledby="home-intelligence-title" className="border-t border-white/10 py-8">
      <div className="max-w-2xl">
        <p className="section-label">YouMine Intelligence</p>
        <h2 id="home-intelligence-title" className="mt-2 text-2xl font-semibold text-white sm:text-3xl">The numbers behind the industry.</h2>
        <p className="mt-3 text-sm leading-6 text-slate-300">Explore mining and energy data through country comparisons, interactive charts and independent analysis.</p>
      </div>

      <div className="mt-8 grid gap-3 md:grid-cols-3">
        {reports.map((report) => (
          <article key={report.slug} className="min-w-0 rounded-lg border border-white/10 bg-white/[0.035] transition hover:border-cyan-200/30 hover:bg-white/[0.06]">
            <Link href={reportPath(report.slug)} className="group flex h-full flex-col gap-3 p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
              <p className="text-xs font-semibold uppercase text-cyan-200">{report.kicker}</p>
              <h3 className="text-lg font-semibold leading-6 text-white group-hover:text-cyan-100">{report.title}</h3>
              <p className="flex-1 text-sm leading-6 text-slate-400">{report.summary}</p>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-cyan-200">Read report <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-5">
        <Link href="/intelligence" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cyan-300 px-4 text-sm font-bold text-slate-950 transition hover:bg-cyan-200">
          Explore Intelligence <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/intelligence/reports" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan-200 transition hover:text-white">
          View all reports <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
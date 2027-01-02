import Link from "next/link";
import IndustrySelect from "@/app/components/IndustrySelect.client";
import { getSiteMarketFromCookie } from "@/lib/siteMarketServer";
import { siteMarketToUrlValue } from "@/lib/siteMarket";

// Import landing content entries
import environmentalServicesMiningAustralia from "./content/environmental-services-mining-australia";
import geotechnicalConsultantsWA from "./content/geotechnical-consultants-wa";
import mineEngineeringPlanningAustralia from "./content/mine-engineering-planning-consultants-australia";
import miningConsultantsBrisbaneQueensland from "./content/mining-consultants-brisbane-queensland";
import miningConsultantsPerthWA from "./content/mining-consultants-perth-western-australia";
import openPitEngineeringAustralia from "./content/open-pit-engineering-consultants-australia";
import miningSafetyAustralia from "./content/mining-safety-consultants-australia";
import reservoirEngineeringAustralia from "./content/reservoir-engineering-consultants-australia";
import offshoreSubseaEngineeringAustralia from "./content/offshore-subsea-engineering-consultants-australia";
import assetIntegrityAustralia from "./content/asset-integrity-consultants-australia";

const MINING_LANDING_PAGES = [
  {
    slug: openPitEngineeringAustralia.slug,
    title: openPitEngineeringAustralia.title,
    badge: "Australia-wide",
    summary:
      "Independent open pit engineering consultants for pit and dump design, haulage, drill & blast, scheduling and execution support.",
  },
  {
    slug: mineEngineeringPlanningAustralia.slug,
    title: mineEngineeringPlanningAustralia.title,
    badge: "Australia-wide",
    summary:
      "Mine engineering and planning consultants for studies, scheduling, fleet optimisation, cost control and execution readiness.",
  },
  {
    slug: miningConsultantsPerthWA.slug,
    title: miningConsultantsPerthWA.title,
    badge: "Western Australia",
    summary:
      "Perth and WA-based mining consultants for studies, planning, geotechnical, drill & blast, productivity and closure.",
  },
  {
    slug: miningConsultantsBrisbaneQueensland.slug,
    title: miningConsultantsBrisbaneQueensland.title,
    badge: "Queensland",
    summary:
      "Brisbane and Queensland mining consultants covering studies, planning, geotechnical, drill & blast and productivity uplift.",
  },
  {
    slug: geotechnicalConsultantsWA.slug,
    title: geotechnicalConsultantsWA.title,
    badge: "Western Australia",
    summary:
      "Geotechnical consultants for WA pits and underground mines, including slope design, monitoring and ground control.",
  },
  {
    slug: environmentalServicesMiningAustralia.slug,
    title: environmentalServicesMiningAustralia.title,
    badge: "Environmental · Australia",
    summary:
      "Environmental services for mining approvals, closure, rehabilitation, water, ESG reporting and community engagement across Australia.",
  },
  {
    slug: miningSafetyAustralia.slug,
    title: miningSafetyAustralia.title,
    badge: "Safety · Australia",
    summary:
      "Mining safety consultants across Australia for risk assessments, critical controls, incident investigations and field leadership.",
  },
];

const OIL_GAS_LANDING_PAGES = [
  {
    slug: reservoirEngineeringAustralia.slug,
    title: reservoirEngineeringAustralia.title,
    badge: "Subsurface",
    summary: "Reservoir engineering consultants for reserves, forecasting, surveillance, simulation support and field development decisions.",
  },
  {
    slug: offshoreSubseaEngineeringAustralia.slug,
    title: offshoreSubseaEngineeringAustralia.title,
    badge: "Offshore + subsea",
    summary: "Offshore and subsea engineering consultants for pipelines, marine structures, brownfield modifications and installation support.",
  },
  {
    slug: assetIntegrityAustralia.slug,
    title: assetIntegrityAustralia.title,
    badge: "Integrity",
    summary: "Asset integrity consultants for corrosion, inspection, shutdowns, reliability, maintenance strategy and brownfield performance uplift.",
  },
];

function getLandingContent(market) {
  if (market === "oil_gas") {
    return {
      title: "Discover oil and gas consultants by specialty",
      description: "Browse focused entry points for oil and gas consultants across subsurface, wells, facilities, integrity, and project delivery.",
      eyebrow: "Oil & Gas hubs",
      heading: "Discover oil and gas consultants through focused search pages",
      intro: "Start with high-intent landing pages built around specialist Oil & Gas search themes, then move into the filtered consultants directory.",
      pages: OIL_GAS_LANDING_PAGES,
    };
  }

  return {
    title: "Discover mining consultants by region",
    description: "Browse curated landing pages for mining consultants across Australia by region and speciality.",
    eyebrow: "Landing pages",
    heading: "Discover consultants by region & specialty",
    intro: "Jump into focused pages for key mining regions and services. Each page highlights relevant consultants and search entry points.",
    pages: MINING_LANDING_PAGES,
  };
}

export async function generateMetadata() {
  const market = await getSiteMarketFromCookie();
  const content = getLandingContent(market);

  return {
    title: content.title,
    description: content.description,
    alternates: { canonical: "/landing" },
  };
}

export default async function LandingIndexPage() {
  const market = await getSiteMarketFromCookie();
  const content = getLandingContent(market);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="site-market-shell space-y-8" data-market={market}>
        <header className="site-market-hero rounded-3xl border p-8 ring-1 ring-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="site-market-kicker text-xs">{content.eyebrow}</p>
            <IndustrySelect market={market} />
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {content.heading}
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-200">
            {content.intro}
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {content.pages.map((page) => (
            <Link
              key={page.slug}
              href={`/landing/${page.slug}`}
              className="site-market-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-sm ring-1 ring-white/5 transition hover:-translate-y-[2px] hover:bg-white/[0.06]"
            >
              <div>
                <span className="site-market-pill inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
                  {page.badge}
                </span>
                <h2 className="mt-3 text-sm font-semibold text-white">
                  {page.title}
                </h2>
                <p className="mt-2 text-xs text-slate-300 line-clamp-3">
                  {page.summary}
                </p>
              </div>
              <div className="site-market-kicker mt-4 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1">
                  View page
                  <svg
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10.293 3.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H4a1 1 0 110-2h9.586l-3.293-3.293a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}

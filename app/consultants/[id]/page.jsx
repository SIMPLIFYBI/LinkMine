import { socialOpenGraph } from "@/lib/socialMetadata";
export const runtime = "nodejs";
export const revalidate = 180; // 3 minutes

import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { fetchPlaceDetails } from "@/lib/googlePlaces";
import { consultantPublicPath, isUuid } from "@/lib/consultantUrls";
import { siteUrl } from "@/lib/siteUrl";
import ConsultantClaimButton from "@/app/components/ConsultantClaimButton";
import ConsultantSocialLinks from "@/app/components/ConsultantSocialLinks";
import TrackView from "./TrackView.client.jsx";
import ContactConsultantButton from "./ContactConsultantButton.client.jsx";
import ConsultantTabs from "./ConsultantTabs";
import PermissionsGate from "./PermissionsGate.client.jsx";
import ConsultantTrainingSection from "./ConsultantTrainingSection.client.jsx";

function truncateText(value, maxLength = 160) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxLength) return normalized;
  const truncated = normalized.slice(0, Math.max(0, maxLength - 3));
  const lastSpace = truncated.lastIndexOf(" ");
  return `${(lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated).trimEnd()}...`;
}

function getBackHref(value) {
  const href = typeof value === "string" ? value : "";
  return href.startsWith("/") && !href.startsWith("//") ? href : "/consultants";
}

function getProfileMonogram(name) {
  return String(name || "Consultant").trim().slice(0, 2).toUpperCase();
}

function buildConsultantDescription(consultant, services) {
  const serviceNames = Array.isArray(services)
    ? services.map((service) => service?.name).filter(Boolean)
    : [];
  const parts = [consultant?.bio || consultant?.headline];
  if (!consultant?.bio && consultant?.location) parts.push(`Based in ${consultant.location}.`);
  if (!consultant?.bio && serviceNames.length) parts.push(`Services include ${serviceNames.slice(0, 3).join(", ")}.`);

  return truncateText(
    parts.filter(Boolean).join(" ") || `View ${consultant?.display_name || "this provider"} on YouMine.`,
    160
  );
}

function buildProfileSchema(consultant, services, canonicalPath) {
  const sameAs = [
    consultant?.website_url,
    consultant?.linkedin_url,
    consultant?.facebook_url,
    consultant?.twitter_url,
    consultant?.instagram_url,
  ].filter(Boolean);

  const serviceNames = Array.isArray(services)
    ? services.map((service) => service?.name).filter(Boolean)
    : [];

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: consultant?.display_name || "Consultant",
    url: siteUrl(canonicalPath),
    ...(consultant?.headline ? { description: consultant.headline } : {}),
    ...(consultant?.metadata?.logo?.url ? { image: consultant.metadata.logo.url } : {}),
    ...(consultant?.location ? { address: { "@type": "PostalAddress", addressLocality: consultant.location } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(serviceNames.length ? { knowsAbout: serviceNames } : {}),
    ...(consultant?.abn_verified ? { award: "ABN verified on YouMine" } : {}),
  };
}

function buildBreadcrumbSchema(consultant, canonicalPath) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Consultants",
        item: siteUrl("/consultants"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: consultant?.display_name || "Consultant",
        item: siteUrl(canonicalPath),
      },
    ],
  };
}

// Small formatting helpers for public display
function formatAbn(abn) {
  const d = String(abn || "").replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)} ${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
  return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
}
function formatAcn(acn) {
  const d = String(acn || "").replace(/\D/g, "").slice(0, 9);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

async function getConsultant(identifier) {
  const sb = await supabaseServerClient();

  const trimmedIdentifier = String(identifier || "").trim();
  if (!trimmedIdentifier) return null;

  const consultantQuery = sb
    .from("consultants")
    // Added view_count to select; removed COUNT logic
    .select("*, view_count, linkedin_url, facebook_url, twitter_url, instagram_url")
    .limit(1);

  const consultantFilter = isUuid(trimmedIdentifier)
    ? consultantQuery.eq("id", trimmedIdentifier)
    : consultantQuery.eq("slug", trimmedIdentifier);

  const { data } = await consultantFilter.maybeSingle();

  if (!data || data.visibility !== "public") return null;
  if (!["consultant", "creator", "both"].includes(String(data.profile_type || "consultant"))) return null;

  const consultantId = data.id;

  const { data: svc } = await sb
    .from("consultant_services")
    .select("service:service_id (name, slug)")
    .eq("consultant_id", consultantId);

  const { data: ports } = await sb
    .from("portfolios")
    .select("id, title, description, media_urls, links, created_at")
    .eq("consultant_id", consultantId)
    .order("created_at", { ascending: false });

  const { count: viewsCount = 0 } = await sb
    .from("consultant_page_views")
    .select("id", { head: true, count: "exact" })
    .eq("consultant_id", consultantId);

  const { data: trainingCourses } = await sb
    .from("training_courses")
    .select(`
      id,
      consultant_id,
      title,
      slug,
      summary,
      description,
      category,
      tags,
      level,
      duration_hours,
      delivery_default,
      status,
      sessions:training_sessions (
        id,
        starts_at,
        ends_at,
        timezone,
        delivery_method,
        location_name,
        suburb,
        state,
        country,
        join_url,
        booking_url,
        capacity,
        bookings_enabled,
        availability_display,
        price_cents,
        currency,
        gst_included,
        status
      )
    `)
    .eq("consultant_id", consultantId)
    .eq("status", "published");

  const normalizedTrainingCourses = (trainingCourses || [])
    .map((course) => ({
      ...course,
      sessions: (course.sessions || [])
        .filter((session) => session.status === "scheduled")
        .sort((a, b) => String(a.starts_at || "").localeCompare(String(b.starts_at || ""))),
    }))
    .sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));

  return {
    consultant: data,
    services: (svc || []).map((r) => r.service).filter(Boolean),
    ports: ports || [],
    viewsCount: viewsCount || 0,
    trainingCourses: normalizedTrainingCourses,
  };
}

export async function generateMetadata(props) {
  const { id: consultantIdentifier } = await props.params;
  const data = await getConsultant(consultantIdentifier);

  if (!data) {
    return {
      title: "Consultant not found · YouMine",
      description: "This consultant profile is no longer available on YouMine.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const { consultant, services } = data;
  const titleParts = [consultant.display_name];
  const primaryService = Array.isArray(services)
    ? services.map((service) => service?.name).filter(Boolean)[0]
    : null;

  const headline = String(consultant.headline || "").replace(/\s+/g, " ").trim();
  if (headline && headline.length <= 60 && !headline.toLowerCase().includes(String(consultant.display_name || "").toLowerCase())) {
    titleParts.push(headline);
  } else if (primaryService) {
    titleParts.push(primaryService);
  } else if (consultant.location) {
    titleParts.push(consultant.location);
  }

  const description = buildConsultantDescription(consultant, services);
  const image = consultant?.metadata?.logo?.url;
  const canonical = consultantPublicPath(consultant);

  return {
    title: titleParts.join(" · "),
    description,
    alternates: {
      canonical,
    },
    openGraph: socialOpenGraph({
      url: canonical,
      type: "profile",
      image: image ? { url: image, alt: `${consultant.display_name} on YouMine` } : undefined,
    }),
  };
}

export default async function ConsultantPage(props) {
  const { id: consultantIdentifier } = await props.params;
  const searchParams = await props.searchParams;
  const backHref = getBackHref(searchParams?.backTo);
  const data = await getConsultant(consultantIdentifier);
  if (!data) return notFound();

  const { consultant, services, ports, viewsCount, trainingCourses } = data;
  const consultantId = consultant.id;
  const canonicalPath = consultantPublicPath(consultant);
  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      buildProfileSchema(consultant, services, canonicalPath),
      buildBreadcrumbSchema(consultant, canonicalPath),
    ],
  };

  if (isUuid(consultantIdentifier) && consultant.slug) {
    const params = new URLSearchParams();
    Object.entries(searchParams || {}).forEach(([key, value]) => {
      if (value == null) return;
      if (Array.isArray(value)) {
        value.forEach((v) => params.append(key, String(v)));
        return;
      }
      params.set(key, String(value));
    });

    permanentRedirect(`${canonicalPath}${params.toString() ? `?${params.toString()}` : ""}`);
  }

  const place = consultant.place_id
    ? await fetchPlaceDetails(consultant.place_id)
    : null;

  const rating = place?.rating ?? null;
  const reviewCount = place?.user_ratings_total ?? null;
  const topReviews = Array.isArray(place?.reviews)
    ? place.reviews.slice(0, 3)
    : [];

  return (
    <main className="relative mx-auto w-full max-w-4xl px-6 py-10 space-y-6">
      <TrackView consultantId={consultantId} source="consultant_profile" />

      <div className="flex items-start justify-between">
        <Link href={backHref} className="text-sky-300 hover:underline">
          ← Back
        </Link>
        <PermissionsGate
          consultantId={consultantId}
          displayName={consultant.display_name}
          initialViewsCount={Number(viewsCount ?? 0)}
        />
      </div>

      <header className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          {consultant?.metadata?.logo?.url ? (
            <img
              src={consultant.metadata.logo.url}
              alt={`${consultant.display_name} logo`}
              width={112}
              height={112}
              decoding="async"
              loading="eager"
              className="h-28 w-28 shrink-0 rounded-lg bg-white/5 object-contain"
            />
          ) : (
            <div aria-label={`${consultant.display_name} monogram`} className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg border border-sky-200/25 bg-[linear-gradient(145deg,rgba(56,189,248,0.34),rgba(30,41,59,0.72))] text-3xl font-semibold text-sky-50 shadow-[0_16px_36px_-24px_rgba(56,189,248,0.9)]">
              {getProfileMonogram(consultant.display_name)}
            </div>
          )}
          <div>
            <h1 className="text-3xl font-semibold text-slate-50">{consultant.display_name}</h1>
            {consultant.abn_verified ? (
              <div className="mt-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-100">
                  ✓ ABN verified
                </span>
              </div>
            ) : null}
            {consultant.headline ? (
              <p className="mt-1 text-sm text-slate-300">{consultant.headline}</p>
            ) : null}
            <ConsultantSocialLinks
              links={{
                linkedin_url: consultant.linkedin_url,
                facebook_url: consultant.facebook_url,
                twitter_url: consultant.twitter_url,
                instagram_url: consultant.instagram_url,
              }}
              className="mt-3"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ContactConsultantButton
            consultantId={consultantId}
            redirectPath={canonicalPath}
            consultantName={consultant.display_name}
          />
        </div>
      </header>

      <ConsultantTabs consultantId={consultant.id} consultantPathBase={canonicalPath} active="profile" />

      <div className="mt-8 grid gap-6 lg:grid-cols-[2fr,1fr]">
        <section className="space-y-6">
          <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-slate-100 shadow-sm ring-1 ring-white/5">
            <h2 className="text-lg font-semibold text-white">About</h2>
            {consultant.bio ? (
              <p className="mt-3 whitespace-pre-line text-sm text-slate-200">
                {consultant.bio}
              </p>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                This consultant hasn’t added a bio yet.
              </p>
            )}
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-slate-100 shadow-sm ring-1 ring-white/5">
            <h2 className="text-lg font-semibold text-white">
              Services offered
            </h2>
            {services.length ? (
              <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                {services.map((svc) => (
                  <li
                    key={svc.slug ?? svc.name}
                    className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-slate-200"
                  >
                    {svc.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                No services listed yet.
              </p>
            )}
          </article>

          <ConsultantTrainingSection
            consultantId={consultant.id}
            consultantName={consultant.display_name}
            initialCourses={trainingCourses}
          />

          {ports.length ? (
            <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-slate-100 shadow-sm ring-1 ring-white/5">
              <h2 className="text-lg font-semibold text-white">
                Portfolio highlights
              </h2>
              <div className="mt-4 space-y-5">
                {ports.map((port) => (
                  <div
                    key={port.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.06] p-4"
                  >
                    <div className="text-sm font-semibold text-white">
                      {port.title}
                    </div>
                    {port.description ? (
                      <p className="mt-2 text-sm text-slate-300">
                        {port.description}
                      </p>
                    ) : null}
                    {Array.isArray(port.links) && port.links.length ? (
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        {port.links.map((link) => (
                          <Link
                            key={link}
                            href={link}
                            target="_blank"
                            className="rounded-full border border-sky-400/50 bg-sky-500/10 px-3 py-1 text-sky-100 hover:border-sky-300 hover:bg-sky-500/20"
                          >
                            View link
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </article>
          ) : null}

          {rating ? (
            <article className="rounded-3xl border border-amber-400/20 bg-amber-400/10 p-6 text-slate-100 shadow-sm">
              <h2 className="text-lg font-semibold text-white">
                Google rating
              </h2>
              <div className="mt-4 flex items-center gap-3 text-xl font-semibold text-amber-200">
                <span>{rating.toFixed(1)}</span>
                <div className="flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <span key={idx}>★</span>
                  ))}
                </div>
              </div>
              {typeof reviewCount === "number" ? (
                <p className="mt-2 text-sm text-amber-100/80">
                  Based on {reviewCount} Google review
                  {reviewCount === 1 ? "" : "s"}.
                </p>
              ) : null}
              {topReviews.length ? (
                <ul className="mt-4 space-y-4">
                  {topReviews.map((rev, idx) => {
                    const reviewText =
                      typeof rev?.text === "string"
                        ? rev.text
                        : rev?.text?.text ?? "";

                    if (!reviewText) return null;

                    return (
                      <li
                        key={rev?.time || rev?.author_url || idx}
                        className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">
                            {rev?.author_name ?? "Anonymous reviewer"}
                          </span>
                          {rev?.rating ? (
                            <span className="text-amber-200">
                              {rev.rating} ★
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-slate-200">{reviewText}</p>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </article>
          ) : null}
        </section>

        <aside className="space-y-6">
          {/* NEW: Public business registration box (positive-only) */}
          {consultant.abn_verified ? (
            <article className="rounded-3xl border border-emerald-400/30 bg-emerald-500/10 p-6 text-sm text-emerald-100 shadow-sm ring-1 ring-emerald-400/20">
              <h2 className="text-lg font-semibold text-white">Business registration</h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold">
                  ✓ ABN verified
                </span>
                <span className="text-emerald-200/90">
                  {consultant.abn_entity_name ? <strong>{consultant.abn_entity_name}</strong> : null}
                  {consultant.abn_entity_type ? <> • {consultant.abn_entity_type}</> : null}
                  {consultant.abn ? <> • ABN {formatAbn(consultant.abn)}</> : null}
                  {consultant.acn ? <> • ACN {formatAcn(consultant.acn)}</> : null}
                  {consultant.abn_gst_registered_from ? (
                    <> • GST from {new Date(consultant.abn_gst_registered_from).toLocaleDateString()}</>
                  ) : null}
                </span>
              </div>
              {consultant.abn ? (
                <div className="mt-2 text-xs text-emerald-200/80">
                  Data sourced from ABN Lookup.{" "}
                  <a
                    href={`https://abr.business.gov.au/ABN/View?abn=${String(consultant.abn).replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:no-underline"
                  >
                    View on ABN Lookup
                  </a>
                </div>
              ) : null}
            </article>
          ) : null}

          <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-sm text-slate-200 shadow-sm ring-1 ring-white/5">
            <h2 className="text-lg font-semibold text-white">Contact</h2>
            <dl className="mt-3 space-y-3">
              {consultant.contact_email ? (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">
                    Email
                  </dt>
                  <dd>
                    <a
                      href={`mailto:${consultant.contact_email}`}
                      className="text-sky-300 hover:underline"
                    >
                      {consultant.contact_email}
                    </a>
                  </dd>
                </div>
              ) : null}

              {consultant.phone ? (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">
                    Phone
                  </dt>
                  <dd>{consultant.phone}</dd>
                </div>
              ) : null}

              {consultant.website_url ? (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">
                    Website
                  </dt>
                  <dd>
                    <Link
                      href={consultant.website_url}
                      target="_blank"
                      className="text-sky-300 hover:underline"
                    >
                      {consultant.website_url.replace(/^https?:\/\//, "")}
                    </Link>
                  </dd>
                </div>
              ) : null}

              {consultant.location ? (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">
                    Location
                  </dt>
                  <dd>{consultant.location}</dd>
                </div>
              ) : null}
            </dl>
          </article>

          {/* ...existing Google location card... */}
        </aside>
      </div>

      <div className="mt-10">
        <ConsultantClaimButton
          consultantId={consultantId}
          isClaimed={Boolean(consultant.claimed_by)}
          contactEmail={consultant.contact_email}
        />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemaGraph),
        }}
      />
    </main>
  );
}

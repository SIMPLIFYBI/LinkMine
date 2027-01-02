import { socialOpenGraph } from "@/lib/socialMetadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import ContactEmailClient, { JobDescriptionClient } from "./ContactEmailClient";
import { getJobAvailability } from "@/lib/jobAvailability.mjs";
import { redactContactDetails } from "@/lib/contactRedaction.mjs";
import TrackView from "./TrackView.client";

export const runtime = "nodejs";
export const revalidate = 180; // cache detail for 3 minutes

function truncateText(value, maxLength = 160) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}...`;
}

function buildJobDescription(job) {
  const parts = [];

  if (job?.company) parts.push(`${job.company} is hiring.`);
  if (job?.service?.name) parts.push(`Category: ${job.service.name}.`);
  if (job?.location) parts.push(`Location: ${job.location}.`);
  if (job?.public_description) parts.push(redactContactDetails(job.public_description));

  return truncateText(parts.join(" ") || `View ${job?.title || "this job"} on YouMine.`, 160);
}

async function getJob(id) {
  const sb = supabasePublicServer();
  const authSb = await supabaseServerClient();

  const [{ data: job }, { count: viewsCount = 0 }] = await Promise.all([
    sb
    .from("jobs")
    .select(
      `
        id,
        title,
        public_description,
        location,
        preferred_payment_type,
        urgency,
        company,
        close_date,
        status,
        listing_type,
        created_at,
        service:services(id, name)
      `
    )
    .eq("id", id)
    .in("status", ["open", "closed", "paused"])
    .single(),
    authSb
      .from("job_page_views")
      .select("id", { head: true, count: "exact" })
      .eq("job_id", id),
  ]);

  if (!job) return null;

  // Contact details are loaded separately, for signed-in users only (see /api/jobs/[id]/contact).
  // public_description already has emails and phone numbers hidden; redact again as a safeguard.
  return {
    ...job,
    public_description: redactContactDetails(job.public_description || ""),
    availability: getJobAvailability(job),
    viewsCount: viewsCount || 0,
  };
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const job = await getJob(id);

  if (!job) {
    return {
      title: "Job not found · YouMine",
      description: "This job listing is no longer available on YouMine.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const titleParts = [job.title];

  if (job.company) {
    titleParts.push(job.company);
  } else if (job.location) {
    titleParts.push(job.location);
  }

  const description = buildJobDescription(job);
  const canonical = `/jobs/${job.id}`;
  const closed = job.availability !== "open";
  const title = (closed ? "Closed: " : "") + titleParts.join(" · ");

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    ...(closed ? { robots: { index: false, follow: true } } : {}),
    openGraph: socialOpenGraph({ url: canonical, type: "article" }),
  };
}

export default async function JobDetailPage({ params }) {
  const { id } = await params;            // await params
  const job = await getJob(id);
  if (!job) notFound();
  const isOpen = job.availability === "open";

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12 space-y-8">
      <TrackView jobId={job.id} source="job_detail" />

      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-semibold text-slate-50">{job.title}</h1>
        <p className="text-sm text-slate-300">
          Requested {job.created_at ? new Date(job.created_at).toLocaleDateString() : ""}
          {" • "}
          {job.service?.name || "Uncategorised"}
        </p>
        <div className="inline-flex items-center rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-medium text-slate-200">
          {Number(job.viewsCount || 0).toLocaleString()} view{Number(job.viewsCount || 0) === 1 ? "" : "s"}
        </div>
      </header>

      {!isOpen && <ClosedNotice availability={job.availability} closeDate={job.close_date} />}

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-4">
        <h2 className="text-lg font-medium text-slate-100">Overview</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Info label="Listing type" value={job.listing_type} />
          <Info label="Location" value={job.location} />
          <Info label="Preferred payment type" value={job.preferred_payment_type} />
          <Info label="Urgency" value={job.urgency} />
          <Info label="Company" value={job.company} />
          <Info label="Close date" value={job.close_date} />
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-4">
        <h2 className="text-lg font-medium text-slate-100">Job description</h2>
        <JobDescriptionClient jobId={job.id} publicDescription={job.public_description} />
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6 space-y-3">
        <h2 className="text-lg font-medium text-slate-100">Contact</h2>
        {isOpen ? (
          <ContactEmailClient jobId={job.id} showName />
        ) : (
          <p className="text-sm text-slate-300">This job is no longer taking applications, so contact details are not shown.</p>
        )}
        {!isOpen && (
          <Link
            href="/jobs"
            className="mr-2 inline-flex items-center justify-center rounded-lg border border-sky-300/40 bg-sky-500/10 px-4 py-2 text-sm font-medium text-sky-100 hover:bg-sky-500/20"
          >
            Browse live jobs
          </Link>
        )}
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-100 hover:border-slate-200/60 hover:bg-slate-800"
        >
          Explore YouMine
        </Link>
      </section>
    </main>
  );
}

function ClosedNotice({ availability, closeDate }) {
  const paused = availability === "paused";
  return (
    <div role="status" className="rounded-2xl border border-amber-300/40 bg-amber-500/10 p-5 text-amber-50">
      <p className="text-base font-semibold">{paused ? "This job is paused" : "This job has closed"}</p>
      <p className="mt-1 text-sm text-amber-100/90">
        {paused
          ? "The poster has paused this job and is not taking applications right now."
          : `Applications closed${closeDate ? " after " + closeDate : ""}. You can no longer apply or contact the poster.`}
      </p>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="space-y-1">
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className="text-sm text-slate-200">{value || "Not provided"}</div>
    </div>
  );
}

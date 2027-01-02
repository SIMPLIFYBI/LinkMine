"use client";

import Link from "next/link";

export default function JobsBoardSection({ jobs }) {
  if (!jobs?.length) {
    return (
      <div className="jobs-empty rounded-3xl border border-white/10 bg-white/5 px-6 py-12 text-center text-sm text-slate-300">
        <h2 className="text-lg font-semibold text-slate-50">No live jobs right now</h2>
        <p className="mx-auto mt-2 max-w-[52ch]">
          Every listed role has passed its closing date. New mining and oil &amp; gas jobs are added regularly.
          Get an email when one is posted in your field.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/account?tab=notifications"
            prefetch={false}
            className="inline-flex items-center rounded-full bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-sky-500 hover:to-indigo-500"
          >
            Get job alerts
          </Link>
          <Link
            href="/jobs?tab=my-jobs"
            prefetch={false}
            className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-sky-300/60"
          >
            Post a job
          </Link>
          <Link
            href="/talenthub"
            prefetch={false}
            className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-sky-300/60"
          >
            Create a Talent Hub profile
          </Link>
          <Link
            href="/consultants"
            prefetch={false}
            className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-sky-300/60"
          >
            Find a consultant
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="jobs-card-grid grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {jobs.map((job) => (
        <article
          key={job.id}
          className="jobs-card flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-6 shadow-lg ring-1 ring-white/5 transition hover:border-sky-300/60 hover:ring-sky-400/30"
        >
          <div className="jobs-card-meta mb-3 flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
            <span>{job.service?.name || "General"}</span>
            <span>{job.listing_type}</span>
          </div>

          <h2 className="text-lg font-semibold text-slate-50">{job.title}</h2>
          <p className="mt-2 line-clamp-3 text-sm text-slate-300">
            {job.description || "No description supplied."}
          </p>

          <dl className="mt-4 space-y-2 text-sm text-slate-200/80">
            <Detail label="Company" value={job.company} />
            <Detail label="Location" value={job.location} />
            <Detail label="Payment" value={job.preferred_payment_type} />
            <Detail label="Urgency" value={job.urgency} />
            <Detail
              label="Listed"
              value={
                job.created_at
                  ? new Date(job.created_at).toLocaleDateString()
                  : null
              }
            />
          </dl>

          <div className="mt-auto pt-6">
            <Link
              href={`/jobs/${job.id}`}
              prefetch
              className="jobs-card-cta inline-flex items-center justify-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-sky-300/60 hover:bg-sky-500/10"
            >
              View job
            </Link>
          </div>
        </article>
      ))}
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-100">
        {value || "Not provided"}
      </span>
    </div>
  );
}
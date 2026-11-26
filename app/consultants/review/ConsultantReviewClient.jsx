"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import EventReviewList from "./EventReviewList";
import JobReviewList from "./JobReviewList";

const EVENT_FIELDS =
  "id, submitted_at, submitted_by, title, summary, starts_at, ends_at, timezone, delivery_method, location_name, suburb, state, country, join_url, external_url, organizer_name, organizer_url, tags, status";

const JOB_FIELDS =
  "id, title, description, location, country_code, global_region, company, listing_type, close_date, contact_email, contact_name, recipient_ids, created_at, status, created_by";

export default function ConsultantReviewClient({ kind }) {
  const [state, setState] = useState(null);
  const isJobs = kind === "jobs";

  useEffect(() => {
    let active = true;
    async function load() {
      const sb = supabaseBrowser();
      const { data: session, error: sessionError } = await sb.auth.getSession();
      if (!session?.session?.user) {
        if (active) setState({ error: sessionError?.message || "Please sign in to access admin review." });
        return;
      }

      const { data, error } = await (isJobs
        ? sb.from("jobs").select(JOB_FIELDS).neq("status", "deleted").order("created_at", { ascending: false })
        : sb.from("event_submissions").select(EVENT_FIELDS).eq("status", "pending").order("submitted_at", { ascending: false }));

      if (active) setState({ items: data ?? [], error: error?.message });
    }
    load().catch((error) => {
      if (active) setState({ error: error.message });
    });
    return () => { active = false; };
  }, [isJobs]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 py-6 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-white">{isJobs ? "Jobs review" : "Event submissions"}</h1>
        <p className="text-sm text-slate-400">
          {isJobs ? "Approve, suspend, reopen, or delete job listings." : "Approve or reject pending events."}
        </p>
      </header>
      {!state ? (
        <p role="status" className="text-sm text-slate-300">Loading…</p>
      ) : state.error ? (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">{state.error}</p>
      ) : isJobs ? (
        <JobReviewList initialJobs={state.items} />
      ) : (
        <EventReviewList initialEvents={state.items} />
      )}
    </main>
  );
}

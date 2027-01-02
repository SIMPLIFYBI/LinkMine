"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

// Contact details are never part of the page. Signed-in visitors fetch them after load;
// everyone else sees a login prompt. Both components on the page share one request.
const requests = new Map();

function loadContact(jobId) {
  if (!requests.has(jobId)) {
    requests.set(
      jobId,
      fetch(`/api/jobs/${encodeURIComponent(jobId)}/contact`, { cache: "no-store", credentials: "same-origin" })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)
    );
  }
  return requests.get(jobId);
}

function useJobContact(jobId) {
  const [state, setState] = useState({ status: "loading", contact: null });

  useEffect(() => {
    let active = true;
    supabaseBrowser()
      .auth.getSession()
      .then(async ({ data }) => {
        if (!data?.session) {
          if (active) setState({ status: "guest", contact: null });
          return;
        }
        const contact = await loadContact(jobId);
        if (active) setState({ status: contact?.ok ? "ready" : "error", contact });
      })
      .catch(() => active && setState({ status: "guest", contact: null }));
    return () => {
      active = false;
    };
  }, [jobId]);

  return state;
}

// Shows the description with contact details hidden, then the full text for signed-in users.
export function JobDescriptionClient({ jobId, publicDescription }) {
  const { status, contact } = useJobContact(jobId);
  const text = status === "ready" && contact?.description ? contact.description : publicDescription;
  return <p className="whitespace-pre-line text-slate-200">{text || "No description supplied."}</p>;
}

export default function ContactEmailClient({ jobId, showName = false }) {
  const { status, contact } = useJobContact(jobId);

  if (status === "loading") {
    return <p className="text-sm text-slate-400">Loading contact details…</p>;
  }

  if (status === "ready") {
    if (contact.availability !== "open") return null;
    return (
      <div className="space-y-1 text-sm text-slate-300">
        {showName && <p className="text-slate-200">{contact.contactName || "Contact name not supplied"}</p>}
        {contact.contactEmail ? (
          <p>
            Interested? Reach out at{" "}
            <a href={`mailto:${contact.contactEmail}`} className="font-semibold text-sky-300 hover:text-sky-200">
              {contact.contactEmail}
            </a>
            .
          </p>
        ) : (
          <p>No contact email supplied.</p>
        )}
      </div>
    );
  }

  if (status === "error") {
    return <p className="text-sm text-slate-400">Contact details could not be loaded. Refresh to try again.</p>;
  }

  const redirect = encodeURIComponent(`/jobs/${jobId}`);
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-slate-900/50 px-4 py-3 text-sm text-slate-300">
      <p className="font-semibold text-slate-100">Log in to view contact details</p>
      <p>
        <Link href={`/login?redirect=${redirect}`} className="font-semibold text-sky-300 hover:text-sky-200">
          Log in
        </Link>{" "}
        or{" "}
        <Link href={`/signup?redirect=${redirect}`} className="font-semibold text-sky-300 hover:text-sky-200">
          create a free account
        </Link>
        .
      </p>
    </div>
  );
}

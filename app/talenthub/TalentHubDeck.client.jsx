"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import CareerNav from "@/app/components/CareerNav";
import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Search, Send, Star, UserRound, X } from "lucide-react";
import { getTalentOpportunityStatus } from "@/lib/talentOpportunityStatuses";
import { INITIAL_CONNECTION_CONTACT_DETAILS_MESSAGE, initialConnectionMessageHasContactDetails } from "@/lib/talentConnectionMessage";
import { formatAvailability, formatExperienceLength, monthsBetween, updateDirectory } from "@/lib/talentDirectory.mjs";
import { redactContactDetails } from "@/lib/contactRedaction.mjs";
import { perthToday } from "@/lib/jobAvailability.mjs";
import TalentDirectory, { TalentIntro, WorkerDetails } from "./TalentDirectory.client";
import styles from "./talent.module.css";

const MyProfileForm = dynamic(() => import("./MyProfileForm.client"), {
  loading: () => <p role="status" className={styles.saveHint}>Opening your profile…</p>,
});

const tabs = [
  { key: "candidates", label: "Explore", icon: Search },
  { key: "favourites", label: "Favourites", icon: Star },
  { key: "connections", label: "Connections", icon: MessagesSquare },
  { key: "my-profile", label: "My profile", icon: UserRound },
];

function createWorkerPreview(profile, roleOptions, workingRightsOptions) {
  const displayName = profile?.talentAlias || "Unnamed talent";
  // Mirror the public directory: contact details hidden, no employers or dates.
  const bio = redactContactDetails(String(profile?.bio || "").trim());
  const selectedRoleIds = new Set(profile?.roleCategoryIds || []);
  const roles = (roleOptions || [])
    .filter((option) => selectedRoleIds.has(option.id))
    .map((option) => ({ name: option.name, slug: option.slug }));
  const workingRights = (workingRightsOptions || []).find(
    (option) => option.slug === profile?.workingRightsSlug
  )?.name || null;
  const experiences = (profile?.experiences || [])
    .filter((job) => job.roleTitle || job.company || job.description)
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || (a.position ?? 0) - (b.position ?? 0))
    .slice(0, 3)
    .map((experience) => ({
      roleTitle: redactContactDetails(experience?.roleTitle || ""),
      description: redactContactDetails(experience?.description || ""),
      dateRange: formatExperienceLength(
        monthsBetween(experience?.startDate, experience?.isCurrent ? perthToday() : experience?.endDate),
        experience?.isCurrent
      ),
    }));

  return {
    id: profile?.publicId || null,
    displayName,
    aliasDescriptor: profile?.aliasDescriptor || "",
    aliasAnimal: profile?.aliasAnimal || "",
    avatarBackground: profile?.avatarBackground || "sage",
    headline: redactContactDetails(profile?.headline || ""),
    bioPreview: bio.length > 240 ? bio.slice(0, 240).trimEnd() + "…" : bio,
    location: profile?.location || "",
    roles,
    opportunityStatus: getTalentOpportunityStatus(profile?.opportunityStatus)?.label || null,
    availability: formatAvailability(profile?.availableNow, profile?.availableFrom),
    workingRights,
    experiences,
    isExample: Boolean(profile?.isTestProfile || profile?.originalExample),
    originalExample: Boolean(profile?.originalExample),
  };
}

function RequestConnectionPanel({ worker }) {
  const formRef = useRef(null);
  const [profile, setProfile] = useState({ displayName: "", companyName: "", roleTitle: "", contactEmail: "" });
  const [request, setRequest] = useState({ intent: "role", opportunityTitle: "", opportunityLocation: "", opportunityUrl: "", message: "" });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;
    formRef.current?.scrollIntoView({ block: "nearest" });
    fetch("/api/talent/requester-profile")
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!active) return;
        if (!response.ok) throw new Error(data?.error || "Unable to load requester profile.");
        if (data.profile) {
          setProfile({
            displayName: data.profile.display_name || "",
            companyName: data.profile.company_name || "",
            roleTitle: data.profile.role_title || "",
            contactEmail: data.profile.contact_email || "",
          });
        }
      })
      .catch((error) => active && setStatus({ ok: false, text: error.message || "Unable to load your details." }))
      .finally(() => active && setLoadingProfile(false));
    return () => { active = false; };
  }, []);

  function updateProfile(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  function updateRequest(field, value) {
    setRequest((current) => ({ ...current, [field]: value }));
  }

  const messageHasContactDetails = initialConnectionMessageHasContactDetails(request.message);

  async function submit(event) {
    event.preventDefault();
    if (messageHasContactDetails) {
      setStatus({ ok: false, text: INITIAL_CONNECTION_CONTACT_DETAILS_MESSAGE });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const profileResponse = await fetch("/api/talent/requester-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const profileData = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) throw new Error(profileData?.error || "Unable to save requester details.");

      const requestResponse = await fetch("/api/talent/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidatePublicId: worker.id, ...request }),
      });
      const requestData = await requestResponse.json().catch(() => ({}));
      if (!requestResponse.ok) throw new Error(requestData?.error || "Unable to send connection request.");
      setStatus({ ok: true, text: "Request sent. The candidate can now decide whether to connect." });
    } catch (error) {
      setStatus({ ok: false, text: error?.message || "Unable to send connection request." });
    } finally {
      setSaving(false);
    }
  }

  const fieldClass = "w-full rounded-xl border border-white/10 bg-slate-950/35 px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20";

  return (
    <form ref={formRef} onSubmit={submit} className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.06] p-5">
      <div className="flex items-start gap-3">
        <Send className="mt-0.5 h-5 w-5 shrink-0 text-cyan-200" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-white">Request to connect</h3>
          <p className="mt-1 text-sm leading-6 text-slate-300">Tell {worker.displayName} who you are and what you’re offering. Leave contact details out of your first message.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <input className={fieldClass} value={profile.displayName} onChange={(event) => updateProfile("displayName", event.target.value)} aria-label="Your name" placeholder="Your name" disabled={loadingProfile || saving} required />
        <input className={fieldClass} value={profile.companyName} onChange={(event) => updateProfile("companyName", event.target.value)} aria-label="Company" placeholder="Company" disabled={loadingProfile || saving} />
        <input className={fieldClass} value={profile.roleTitle} onChange={(event) => updateProfile("roleTitle", event.target.value)} aria-label="Your role" placeholder="Your role" disabled={loadingProfile || saving} />
        <input type="email" className={fieldClass} value={profile.contactEmail} onChange={(event) => updateProfile("contactEmail", event.target.value)} aria-label="Work email (optional)" placeholder="Work email (optional)" disabled={loadingProfile || saving} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <select aria-label="Type of opportunity" className={fieldClass} value={request.intent} onChange={(event) => updateRequest("intent", event.target.value)} disabled={saving}>
          <option value="role">Permanent role</option>
          <option value="contract">Contract</option>
          <option value="consulting">Consulting</option>
          <option value="exploratory">Exploratory conversation</option>
        </select>
        <input className={fieldClass} value={request.opportunityTitle} onChange={(event) => updateRequest("opportunityTitle", event.target.value)} aria-label="Opportunity title (optional)" placeholder="Opportunity title (optional)" disabled={saving} />
        <input className={fieldClass} value={request.opportunityLocation} onChange={(event) => updateRequest("opportunityLocation", event.target.value)} aria-label="Location / work arrangement" placeholder="Location / work arrangement" disabled={saving} />
        <input type="url" className={fieldClass} value={request.opportunityUrl} onChange={(event) => updateRequest("opportunityUrl", event.target.value)} aria-label="Opportunity link (optional)" placeholder="Opportunity link (optional)" disabled={saving} />
      </div>
      <textarea className={`${fieldClass} mt-3 min-h-28 resize-y ${messageHasContactDetails ? "border-rose-400/70 focus:border-rose-300/70 focus:ring-rose-300/20" : ""}`} value={request.message} onChange={(event) => updateRequest("message", event.target.value)} aria-label="Why would this be a worthwhile conversation?" placeholder="Why would this be a worthwhile conversation?" disabled={saving} required maxLength={4000} aria-describedby="connection-message-guidance" />
      <p id="connection-message-guidance" className={`mt-2 text-xs leading-5 ${messageHasContactDetails ? "text-rose-200" : "text-slate-400"}`}>
        {messageHasContactDetails ? INITIAL_CONNECTION_CONTACT_DETAILS_MESSAGE : "Explain who you are and why you would like to connect. Contact details can be shared after acceptance."}
      </p>

      {status ? <p className={`mt-3 text-sm ${status.ok ? "text-emerald-200" : "text-rose-200"}`} role="status">{status.text}</p> : null}
      <button type="submit" disabled={loadingProfile || saving || status?.ok || messageHasContactDetails} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60">
        <Send className="h-4 w-4" aria-hidden="true" />
        {saving ? "Sending request" : status?.ok ? "Request sent" : "Send request"}
      </button>
    </form>
  );
}

function ConnectionThread({ requestId, onClose }) {
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/talent/requests/${requestId}/messages`)
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!response.ok) throw new Error(data?.error || "Unable to load messages.");
        if (active) setMessages(data.messages || []);
      })
      .catch((messageError) => active && setError(messageError.message || "Unable to load messages."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [requestId]);

  async function sendMessage(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/talent/requests/${requestId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to send message.");
      setMessages((current) => [...current, data.message]);
      setBody("");
    } catch (messageError) {
      setError(messageError.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-cyan-300/20 bg-slate-950/35 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">YouMine conversation</h3>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-300 transition hover:bg-white/5">Close</button>
      </div>
      <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
        {loading ? <p className="text-sm text-slate-400">Loading conversation...</p> : null}
        {!loading && !messages.length ? <p className="text-sm text-slate-400">No messages yet. Start the conversation here.</p> : null}
        {messages.map((message) => <p key={message.id} className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm leading-6 text-slate-200">{message.body}</p>)}
      </div>
      {error ? <p className="mt-3 text-sm text-rose-200">{error}</p> : null}
      <form onSubmit={sendMessage} className="mt-4 flex gap-2">
        <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} aria-label="Write a message" placeholder="Write a message" className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-white/10 bg-slate-950/35 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-300/50" />
        <button type="submit" disabled={sending || !body.trim()} className="h-11 self-end rounded-xl bg-cyan-300 px-4 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60">Send</button>
      </form>
    </div>
  );
}

function ConnectionRequests({ isCandidate, focusRequestId = null, onCountChange }) {
  const [view, setView] = useState(isCandidate ? "received" : "sent");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [openThreadId, setOpenThreadId] = useState(null);

  useEffect(() => {
    setView(isCandidate ? "received" : "sent");
  }, [isCandidate]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetch(`/api/talent/requests?view=${view}`)
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!response.ok) throw new Error(data?.error || "Unable to load connection requests.");
        if (active) setRequests(data.requests || []);
      })
      .catch((requestError) => active && setError(requestError.message || "Unable to load connection requests."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [view]);

  useEffect(() => {
    if (view === "received" && !loading && !error) {
      onCountChange(requests.filter((item) => item.status === "pending").length);
    }
  }, [requests, loading, view, onCountChange, error]);

  useEffect(() => {
    if (!focusRequestId || loading || view !== "received") return;
    const requestElement = document.getElementById(`talent-request-${focusRequestId}`);
    requestElement?.scrollIntoView({ block: "center" });
  }, [focusRequestId, loading, view]);

  async function updateRequest(requestId, status) {
    setBusyId(requestId);
    setError("");
    try {
      const response = await fetch(`/api/talent/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to update this request.");
      setRequests((current) => current.map((request) => request.id === requestId ? { ...request, ...data.request } : request));
    } catch (requestError) {
      setError(requestError.message || "Unable to update this request.");
    } finally {
      setBusyId(null);
    }
  }

  async function shareResume(requestId) {
    setBusyId(requestId);
    setError("");
    try {
      const response = await fetch(`/api/talent/requests/${requestId}/resume`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to share your resume.");
      setRequests((current) => current.map((request) => request.id === requestId ? { ...request, resumeShared: true } : request));
    } catch (requestError) {
      setError(requestError.message || "Unable to share your resume.");
    } finally {
      setBusyId(null);
    }
  }

  async function downloadResume(requestId) {
    setBusyId(requestId);
    setError("");
    try {
      const response = await fetch(`/api/talent/requests/${requestId}/resume`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to check the shared resume.");
      if (!data.shared) throw new Error("The candidate has not shared a resume yet.");
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (requestError) {
      setError(requestError.message || "Unable to download the resume.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className={styles.workspace}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-label">Private connection requests</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">{view === "received" ? "Requests for you" : "Your requests"}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{view === "received" ? "Review who wants to connect before deciding. Accepting keeps the first conversation in YouMine." : "Track the connection requests you have sent. Candidates decide whether to accept."}</p>
        </div>
        {isCandidate ? (
          <div className="flex rounded-xl border border-white/10 p-1 text-sm">
            {["received", "sent"].map((nextView) => (
              <button key={nextView} type="button" onClick={() => { setLoading(true); setRequests([]); setView(nextView); }} aria-pressed={view === nextView} disabled={view === nextView} className={`rounded-lg px-3 py-2 font-semibold transition ${view === nextView ? "bg-cyan-300 text-slate-950" : "text-slate-300 hover:bg-white/5"}`}>
                {nextView === "received" ? "Received" : "Sent"}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {error ? <p className="mt-5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">{error}</p> : null}
      {loading ? <p className="mt-6 text-sm text-slate-400">Loading requests...</p> : null}
      {!loading && !requests.length ? <p className="mt-6 rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-slate-400">{view === "received" ? "No connection requests yet." : "You have not sent any connection requests yet."}</p> : null}
      <div className="mt-6 space-y-4">
        {requests.map((request) => {
          const requester = request.requesterProfile;
          const pending = request.status === "pending";
          return (
            <article id={`talent-request-${request.id}`} key={request.id} className={`rounded-2xl border bg-white/[0.035] p-5 transition ${focusRequestId === request.id ? "border-cyan-300/60 shadow-[0_0_32px_-12px_rgba(34,211,238,0.55)]" : "border-white/10"}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{view === "received" ? requester?.display_name || "YouMine member" : request.opportunity_title || "Connection request"}</p>
                  {view === "received" ? <p className="mt-1 text-sm text-slate-300">{[requester?.role_title, requester?.company_name].filter(Boolean).join(" at ") || "Opportunity details included below"}</p> : null}
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-cyan-100">{request.intent.replace("_", " ")}</p>
                </div>
                <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold capitalize ${request.status === "accepted" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100" : request.status === "declined" || request.status === "blocked" ? "border-rose-400/30 bg-rose-400/10 text-rose-100" : "border-amber-400/30 bg-amber-400/10 text-amber-100"}`}>{request.status}</span>
              </div>
              {request.opportunity_location ? <p className="mt-3 text-sm text-slate-400">{request.opportunity_location}</p> : null}
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-200">{request.message}</p>
              {pending ? (
                <div className="mt-5 flex flex-wrap gap-2">
                  {view === "received" ? (
                    <>
                      <button type="button" disabled={busyId === request.id} onClick={() => updateRequest(request.id, "accepted")} className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60">Accept</button>
                      <button type="button" disabled={busyId === request.id} onClick={() => updateRequest(request.id, "declined")} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5 disabled:opacity-60">Decline</button>
                      <button type="button" disabled={busyId === request.id} onClick={() => updateRequest(request.id, "blocked")} className="rounded-xl px-3 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10 disabled:opacity-60">Block</button>
                    </>
                  ) : <button type="button" disabled={busyId === request.id} onClick={() => updateRequest(request.id, "withdrawn")} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5 disabled:opacity-60">Withdraw request</button>}
                </div>
              ) : null}
              {request.status === "accepted" ? (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setOpenThreadId((current) => current === request.id ? null : request.id)} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5">{openThreadId === request.id ? "Close conversation" : "Open conversation"}</button>
                  {view === "received" ? (
                    <button type="button" disabled={busyId === request.id || request.resumeShared} onClick={() => shareResume(request.id)} className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/16 disabled:opacity-60">
                      {request.resumeShared ? "Resume shared" : "Share current resume"}
                    </button>
                  ) : (
                    <button type="button" disabled={busyId === request.id} onClick={() => downloadResume(request.id)} className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/16 disabled:opacity-60">View shared resume</button>
                  )}
                </div>
              ) : null}
              {openThreadId === request.id ? <ConnectionThread requestId={request.id} onClose={() => setOpenThreadId(null)} /> : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ResumeManager({ hasProfile }) {
  const [resumes, setResumes] = useState([]);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!hasProfile) return;
    let active = true;
    fetch("/api/talent/resumes")
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!response.ok) throw new Error(data?.error || "Unable to load resume.");
        if (active) setResumes(data.resumes || []);
      })
      .catch((error) => active && setStatus(error.message || "Unable to load resume."));
    return () => { active = false; };
  }, [hasProfile]);

  async function uploadResume(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/talent/resumes", { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to upload resume.");
      setResumes((current) => [data.resume, ...current.map((resume) => ({ ...resume, is_current: false }))]);
      setStatus("Current resume updated. It remains private until you share it with a connection.");
    } catch (error) {
      setStatus(error.message || "Unable to upload resume.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  if (!hasProfile) return <p className={styles.saveHint}>Save your profile to add a private CV.</p>;
  const current = resumes.find((resume) => resume.is_current);
  return (
    <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Private CV</h2>
          <p className="mt-2 break-all text-sm leading-6 text-slate-300">{current ? `Current file: ${current.file_name}` : "Upload a CV to share with people you connect with."}</p>
        </div>
        <label className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/16 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={uploadResume} className="sr-only" disabled={!hasProfile || uploading} />
          {uploading ? "Uploading CV" : current ? "Replace CV" : "Upload CV"}
        </label>
      </div>
      {status ? <p className="mt-3 text-sm text-cyan-100" role="status">{status}</p> : null}
    </section>
  );
}

export default function TalentHubDeck({
  workers, currentProfile, roleOptions, workingRightsOptions, userId, isAdmin,
  directoryError, editorError, savedIds, children,
}) {
  const router = useRouter();
  const requestedTab = useSearchParams().get("tab");
  const [workersState, setWorkersState] = useState(workers);
  const [currentProfileState, setCurrentProfileState] = useState(currentProfile);
  const [favouriteIds, setFavouriteIds] = useState(savedIds || []);
  const [editTarget, setAdminEditingProfile] = useState(null);
  const adminEditingProfile = isAdmin && requestedTab === "edit" ? editTarget : null;
  const activeTab = adminEditingProfile ? "my-profile"
    : userId && tabs.some((tab) => tab.key === requestedTab) ? requestedTab : "candidates";
  const [isLoadingAdminProfile, setIsLoadingAdminProfile] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [preview, setPreview] = useState(null);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const [newMatchRequest, setNewMatchRequest] = useState(null);
  const [focusedRequestId, setFocusedRequestId] = useState(null);
  const sectionRef = useRef(null);
  const savedOnly = activeTab === "favourites";
  const hasProfile = Boolean(currentProfileState?.id);

  useEffect(() => { setWorkersState(workers); }, [workers]);
  useEffect(() => { setCurrentProfileState(currentProfile); }, [currentProfile]);
  useEffect(() => { setFavouriteIds(savedIds || []); }, [savedIds]);
  useEffect(() => {
    // Continue supporting profile links in existing signup and onboarding flows.
    if (userId && !requestedTab && window.location.hash === "#my-profile") {
      router.replace("/talenthub?tab=my-profile", { scroll: false });
    }
    if (requestedTab === "connections") setNewMatchRequest(null);
    if (requestedTab !== "edit") setAdminEditingProfile(null);
  }, [userId, requestedTab, router]);

  useEffect(() => {
    if (!currentProfileState?.id) {
      setNewMatchRequest(null);
      setPendingRequestCount(0);
      return undefined;
    }

    let mounted = true;
    async function loadPendingRequestCount() {
      try {
        const response = await fetch("/api/talent/requests?view=received");
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error || "Unable to load pending requests.");
        const pendingRequests = (data.requests || []).filter((request) => request.status === "pending");
        if (!mounted) return;
        setPendingRequestCount(pendingRequests.length);
        let seenRequestIds = new Set();
        try {
          seenRequestIds = new Set(JSON.parse(window.sessionStorage.getItem("youmine-talent-match-seen") || "[]"));
        } catch {
          // Storage is optional; the candidate can still receive the notice.
        }
        const nextMatch = pendingRequests.find((request) => !seenRequestIds.has(request.id));
        setNewMatchRequest((current) => pendingRequests.some((item) => item.id === current?.id) ? current : null);
        if (nextMatch) {
          seenRequestIds.add(nextMatch.id);
          try {
            window.sessionStorage.setItem("youmine-talent-match-seen", JSON.stringify([...seenRequestIds]));
          } catch {
            // Without storage, the request can be shown again after a refresh.
          }
          setNewMatchRequest(nextMatch);
        }
      } catch {
        if (mounted) setPendingRequestCount(0);
      }
    }

    loadPendingRequestCount();
    window.addEventListener("focus", loadPendingRequestCount);
    return () => {
      mounted = false;
      window.removeEventListener("focus", loadPendingRequestCount);
    };
  }, [currentProfileState?.id]);

  function changeTab(tab, adminProfile = null) {
    setAdminEditingProfile(adminProfile);
    const next = adminProfile ? "edit" : tab === "candidates" ? null : tab;
    if (next !== requestedTab) {
      const url = new URL(window.location.href);
      url.hash = "";
      if (next) url.searchParams.set("tab", next);
      else url.searchParams.delete("tab");
      window.history.pushState(null, "", url);
    }
    if (tab === "connections") setNewMatchRequest(null);
    else setFocusedRequestId(null);
    requestAnimationFrame(() => {
      sectionRef.current?.focus({ preventScroll: true });
      sectionRef.current?.scrollIntoView({ block: "start" });
    });
  }

  function handleFavourite(id, saved) {
    setFavouriteIds((current) => saved ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  }

  function handleProfileSaved(profile) {
    const updated = { ...profile, originalExample: (adminEditingProfile || currentProfileState)?.originalExample };
    if (adminEditingProfile) setAdminEditingProfile(updated);
    else setCurrentProfileState(updated);
    const worker = createWorkerPreview(updated, roleOptions, workingRightsOptions);
    setWorkersState((current) => updateDirectory(current, updated, worker));
  }

  async function handleAdminProfileEdit(workerId) {
    if (!workerId || isLoadingAdminProfile) return;
    setIsLoadingAdminProfile(true);
    setAdminError("");
    try {
      const response = await fetch("/api/workers/me/profile?publicId=" + encodeURIComponent(workerId));
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.profile) throw new Error(data?.error || "Unable to load this profile.");
      const originalExample = workersState.find((worker) => worker.id === workerId)?.originalExample;
      changeTab("my-profile", { ...data.profile, originalExample });
    } catch (error) {
      setAdminError(error.message);
    } finally {
      setIsLoadingAdminProfile(false);
    }
  }

  function handleProfileDeleted() {
    const deletedWorkerId = currentProfileState?.publicId;
    setCurrentProfileState({
      id: null,
      talentAlias: "",
      aliasDescriptor: "",
      aliasAnimal: "",
      headline: "",
      bio: "",
      location: "",
      visibility: "public",
      status: "approved",
      opportunityStatus: "open_to_opportunities",
      avatarBackground: "sage",
      workingRightsSlug: "",
      availableNow: false,
      availableFrom: "",
      roleCategoryIds: [],
      experiences: [],
    });
    setWorkersState((current) => current.filter((worker) => worker.id !== deletedWorkerId));
    setFavouriteIds((current) => current.filter((workerId) => workerId !== deletedWorkerId));
    setPendingRequestCount(0);
    setNewMatchRequest(null);
    changeTab("candidates");
  }

  function reviewNewMatch() {
    if (!newMatchRequest) return;
    setFocusedRequestId(newMatchRequest.id);
    setNewMatchRequest(null);
    changeTab("connections");
  }

  function openProfile() {
    changeTab("my-profile");
  }

  return (
    <>
      {activeTab === "candidates" ? (
        <TalentIntro signedIn={Boolean(userId)} onCreate={openProfile} hasProfile={hasProfile} />
      ) : <h1 className={styles.smallTitle}>Talent Hub<span>.</span></h1>}
      <div className={styles.wrap} tabIndex={-1} ref={sectionRef}>
        <CareerNav current="/talenthub" />
        {userId && (
          <nav aria-label="Talent Hub" className={styles.tabs}>
            {tabs.map(({ key, label, icon: Icon }) => (
              <button type="button" key={key} aria-pressed={key === activeTab} onClick={() => changeTab(key)}>
                <Icon size={18} aria-hidden="true" /> {label}
                {key === "connections" && pendingRequestCount > 0 && <span>{pendingRequestCount}</span>}
              </button>
            ))}
          </nav>
        )}
        {newMatchRequest && activeTab !== "connections" && (
          <div className={styles.notice} role="status">
            <p>{newMatchRequest.requesterProfile?.display_name || "A YouMine member"} would like to connect.</p>
            <button type="button" className={styles.secondary} onClick={reviewNewMatch}>Review request</button>
            <button type="button" aria-label="Dismiss" className={styles.iconButton} onClick={() => setNewMatchRequest(null)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        {userId && activeTab === "my-profile" ? (
          editorError && !adminEditingProfile ? (
            <p className={styles.saveHint} role="alert">We couldn’t load your profile. Please reload before editing.</p>
          ) : (
            <>
              <MyProfileForm
                key={adminEditingProfile?.id || "self"}
                initialProfile={adminEditingProfile || currentProfileState}
                roleOptions={roleOptions}
                workingRightsOptions={workingRightsOptions}
                profileEndpoint={adminEditingProfile ? "/api/workers/me/profile?workerId=" + encodeURIComponent(adminEditingProfile.id) : undefined}
                title={adminEditingProfile ? "Edit candidate profile" : hasProfile ? "My profile" : "Create my profile"}
                onSave={handleProfileSaved}
                onPreview={(profile) => setPreview(createWorkerPreview(profile, roleOptions, workingRightsOptions))}
                onDelete={!adminEditingProfile && hasProfile ? handleProfileDeleted : undefined}
                canManageTestProfile={Boolean(adminEditingProfile) && isAdmin}
              />
              {!adminEditingProfile && <ResumeManager hasProfile={hasProfile} />}
              {preview && <WorkerDetails worker={preview} preview onClose={() => setPreview(null)} />}
            </>
          )
        ) : userId && activeTab === "connections" ? (
          <ConnectionRequests isCandidate={hasProfile} focusRequestId={focusedRequestId} onCountChange={setPendingRequestCount} />
        ) : (
          <>
            <TalentDirectory
              key={activeTab}
              workers={savedOnly ? workersState.filter((worker) => favouriteIds.includes(worker.id)) : workersState}
              savedOnly={savedOnly}
              userId={userId}
              ownId={currentProfileState?.publicId || null}
              savedIds={savedIds === null ? null : favouriteIds}
              onFavourite={handleFavourite}
              onCreate={openProfile}
              hasProfile={hasProfile}
              directoryError={directoryError}
              admin={isAdmin ? { edit: handleAdminProfileEdit, loading: isLoadingAdminProfile, error: adminError } : null}
              renderRequest={(worker) => <RequestConnectionPanel worker={worker} />}
            />
            {!savedOnly && children}
          </>
        )}
      </div>
    </>
  );
}

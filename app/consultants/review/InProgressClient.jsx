"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { COUNTRY_OPTIONS, GLOBAL_REGION_OPTIONS } from "@/lib/geoOptions";
import { consultantPublicPath } from "@/lib/consultantUrls";
import CreatorProvisioningPanel from "./CreatorProvisioningPanel.client";

const MAX_LOGO_BYTES = 300_000;
const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const FILTER_CLASS = "min-h-10 min-w-0 rounded-lg border border-white/10 bg-slate-900 px-3 text-sm text-slate-100";
const ACTION_CLASS = "inline-flex min-h-9 items-center justify-center rounded-lg px-2.5 text-xs font-medium transition-colors disabled:opacity-50";
const STATUS_CLASS = {
  pending: "bg-amber-400/10 text-amber-200",
  approved: "bg-emerald-400/10 text-emerald-200",
  rejected: "bg-rose-400/10 text-rose-200",
};

const initial = {
  display_name: "",
  headline: "",
  bio: "",
  company: "",
  location: "",
  country_code: "",
  global_region: "",
  contact_email: "",
  phone: "",
  linkedin_url: "",
  facebook_url: "",
  twitter_url: "",
  instagram_url: "",
  abn: "",
  acn: "",
  is_trainer: false,
  provider_kind: "both",
  visibility: "private",
  metadata: {},
  logo_url: "",
  logo_path: "",
  logo_mime: "",
};

async function deliverListingIntro(consultant) {
  if (consultant.status !== "approved" || consultant.visibility !== "public" || consultant.claimed_by) {
    return "";
  }

  try {
    const sb = supabaseBrowser();
    const { data: { session } } = await sb.auth.getSession();
    const response = await fetch(`/api/consultants/${consultant.id}/status`, {
      method: "POST",
      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
    });
    const result = await response.json();
    if (!response.ok) throw new Error("Listing email request failed.");
    return result.emailWarning || "";
  } catch {
    return "Profile saved. Could not check the listing email. Check Postmark activity before retrying.";
  }
}

function asObject(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

function getLogoFromMetadata(metadata) {
  const m = asObject(metadata) || {};
  const logoObj = asObject(m.logo) || asObject(m.branding?.logo) || asObject(m.profile?.logo) || {};

  const url =
    m.logo_url ||
    m.logoUrl ||
    logoObj.url ||
    logoObj.publicUrl ||
    m.avatar_url ||
    m.image_url ||
    m.photo_url ||
    "";

  const path = logoObj.path || m.logo_path || "";
  const mime = logoObj.mime || "";

  return {
    url: typeof url === "string" ? url : "",
    path: typeof path === "string" ? path : "",
    mime: typeof mime === "string" ? mime : "",
  };
}

export default function InProgressClient({ initialStatus = "all" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(initial);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyLogo, setBusyLogo] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyRow, setBusyRow] = useState(null);
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [revision, setRevision] = useState(0);
  const requestId = useRef(0);
  const rejectionDialog = useRef(null);
  const [rejectionItem, setRejectionItem] = useState(null);

  function refreshList() {
    setRevision((current) => current + 1);
  }

  const loadList = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const sb = supabaseBrowser();
      let q = sb
        .from("consultants")
        .select(
          "id, display_name, headline, bio, company, location, country_code, global_region, contact_email, phone, linkedin_url, facebook_url, twitter_url, instagram_url, abn, acn, is_trainer, provider_kind, visibility, status, metadata, created_at, reviewed_at, reviewer_notes, view_count, invite_email, claimed_by"
        )
        .order("created_at", { ascending: false })
        .limit(statusFilter === "pending" ? 1000 : 200);

      if (visibilityFilter !== "all") {
        q = q.eq("visibility", visibilityFilter);
      }
      if (statusFilter !== "all") {
        q = q.eq("status", statusFilter);
      }

      const { data, error: err } = await q;
      if (err) throw new Error(err.message);
      if (id === requestId.current) setItems(data || []);
    } catch (e) {
      if (id === requestId.current) {
        setItems([]);
        setError(e.message);
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [statusFilter, visibilityFilter]);

  useEffect(() => {
    loadList();
    return () => { requestId.current++; };
  }, [loadList, revision]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function startCreate() {
    setEditing(null);
    setForm(initial);
    setFormOpen(true);
    setMessage("");
    setError("");
  }

  function startEdit(item) {
    const logo = getLogoFromMetadata(item.metadata);
    setEditing(item);
    setForm({
      ...initial,
      ...item,
      provider_kind: item.provider_kind || "both",
      visibility: item.visibility || "private",
      metadata: asObject(item.metadata) || {},
      logo_url: logo.url,
      logo_path: logo.path,
      logo_mime: logo.mime,
    });
    setFormOpen(true);
    setMessage("");
    setError("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setForm(initial);
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const sb = supabaseBrowser();
      const { logo_url, logo_path, logo_mime, metadata, ...fields } = form;

      const baseMetadata = asObject(metadata) || {};
      const cleanLogoUrl = (logo_url || "").trim();
      const cleanLogoPath = (logo_path || "").trim();
      const cleanLogoMime = (logo_mime || "").trim();
      const nextMetadata = { ...baseMetadata };

      if (cleanLogoUrl) {
        nextMetadata.logo_url = cleanLogoUrl;
        const existingLogo = asObject(baseMetadata.logo) || {};
        nextMetadata.logo = {
          ...existingLogo,
          url: cleanLogoUrl,
          ...(cleanLogoPath ? { path: cleanLogoPath } : {}),
          ...(cleanLogoMime ? { mime: cleanLogoMime } : {}),
        };
      } else {
        delete nextMetadata.logo_url;
        nextMetadata.logo = null;
      }

      const payload = {
        ...Object.fromEntries(Object.keys(initial).filter(
          (key) => key in fields
        ).map((key) => [key, fields[key]])),
        visibility: form.visibility || "private",
        metadata: nextMetadata,
      };

      let res;
      if (editing?.id) {
        res = await sb.from("consultants").update(payload).eq("id", editing.id).select().single();
      } else {
        res = await sb.from("consultants").insert([{ ...payload, status: "pending" }]).select().single();
      }
      if (res.error) throw new Error(res.error.message);

      const emailWarning = await deliverListingIntro(res.data);
      setMessage(editing?.id ? "Consultant updated." : "Draft created.");
      refreshList();
      if (emailWarning) setError(emailWarning);
      setEditing(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoFile(file) {
    if (!file) return;
    if (!editing?.id) {
      setError("Save the draft first, then upload the logo.");
      return;
    }
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setError("Logo must be PNG, JPG, or WEBP.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError("Logo too large (max ~300 KB).");
      return;
    }

    setBusyLogo(true);
    setError("");
    setMessage("");
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch(`/api/consultants/${editing.id}/logo/upload`, {
        method: "POST",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || "Logo upload failed.");
      }

      setForm((prev) => ({
        ...prev,
        logo_url: body.publicUrl || "",
        logo_path: body.path || "",
        logo_mime: body.mime || "",
      }));
      setMessage("Logo uploaded. Save changes to apply it to this consultant.");
    } catch (e) {
      setError(e.message || "Logo upload failed.");
    } finally {
      setBusyLogo(false);
    }
  }

  function clearLogo() {
    setForm((prev) => ({
      ...prev,
      logo_url: "",
      logo_path: "",
      logo_mime: "",
    }));
  }

  async function toggleVisibility(item) {
    setBusyRow(item.id);
    setError("");
    setNotice("");
    try {
      const sb = supabaseBrowser();
      const next = item.visibility === "public" ? "private" : "public";
      const { data, error: err } = await sb
        .from("consultants")
        .update({ visibility: next })
        .eq("id", item.id)
        .select("id, status, visibility, claimed_by")
        .single();
      if (err) throw new Error(err.message);
      const emailWarning = await deliverListingIntro(data);
      refreshList();
      if (emailWarning) setNotice(emailWarning);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyRow(null);
    }
  }

  async function toggleInviteEmail(item) {
    setBusyRow(item.id);
    setError("");
    try {
      const sb = supabaseBrowser();
      const next = !item.invite_email;
      const { error: err } = await sb
        .from("consultants")
        .update({ invite_email: next })
        .eq("id", item.id);
      if (err) throw new Error(err.message);
      refreshList();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyRow(null);
    }
  }

async function updateStatus(item, status, reviewerNotes = "") {
    setBusyRow(item.id);
    setError("");
    setNotice("");
    setMessage("");
    try {
      const sb = supabaseBrowser();
      const { data: { session }, error: sessionError } = await sb.auth.getSession();
      if (sessionError) throw new Error(sessionError.message);

      const response = await fetch(`/api/consultants/${item.id}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ status, reviewer_notes: reviewerNotes }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Unable to update consultant status.");
      }

      const name = item.display_name || item.company || "Consultant";
      setMessage(`${name} ${status === "pending" ? "returned to review" : status}.`);
      if (result.emailWarning) {
        setNotice(result.emailWarning);
      } else if (result.emailStatus === "deferred_until_public") {
        setNotice("The listing email will be sent when the profile is made public.");
      } else if (result.emailStatus === "sent_intro") {
        setMessage(`${name} approved. The listing email was sent to the consultant with a copy to info@youmine.com.au.`);
      } else if (result.emailStatus?.startsWith("error:")) {
        setNotice("The decision was saved, but the notification email could not be sent.");
      }
      refreshList();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyRow(null);
    }
  }

  function confirmRejection(item) {
    setRejectionItem(item);
    rejectionDialog.current.querySelector("form").reset();
    rejectionDialog.current.showModal();
  }

  return (
    <section aria-labelledby="consultants-admin-title" className="mx-auto w-full max-w-7xl space-y-5 px-3 py-4 sm:px-5 sm:py-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="consultants-admin-title" className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Consultants</h1>
          <p className="mt-1 text-sm text-slate-400">Review submissions and manage directory listings.</p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          disabled={!!busyRow}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-300 px-3.5 text-sm font-semibold text-slate-950 hover:bg-sky-200 disabled:opacity-50"
        >
          <Plus size={16} aria-hidden="true" />
          Create draft
        </button>
      </header>

      {error && !formOpen && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      )}
      <div role="status" className={formOpen ? "hidden" : "empty:hidden"}>
        {message && (
          <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">{message}</p>
        )}
        {notice && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">{notice}</p>
        )}
      </div>

      <section aria-label="Consultant listings" className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/40">
        <div className="grid grid-cols-2 gap-2 border-b border-white/10 px-3 py-3 sm:flex sm:items-center sm:gap-3 sm:px-4">
          <select
            aria-label="Filter by status"
            className={FILTER_CLASS}
            value={statusFilter}
            disabled={!!busyRow}
            onChange={(event) => { setError(""); setStatusFilter(event.target.value); }}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <select
            aria-label="Filter by visibility"
            className={FILTER_CLASS}
            value={visibilityFilter}
            disabled={!!busyRow}
            onChange={(event) => { setError(""); setVisibilityFilter(event.target.value); }}
          >
            <option value="all">All visibility</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
          {!loading && (
            <span className="col-span-2 text-xs tabular-nums text-slate-400 sm:ml-auto">
              {items.length} shown
            </span>
          )}
        </div>

        <table aria-busy={loading} className="w-full table-fixed text-left text-sm">
          <thead className="bg-slate-900/70 text-xs text-slate-400">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">Consultant</th>
              <th scope="col" className="hidden w-32 px-3 py-2.5 font-medium md:table-cell lg:w-40">Listing</th>
              <th scope="col" className="hidden w-28 px-3 py-2.5 font-medium lg:table-cell">Activity</th>
              <th scope="col" className="w-[44%] px-3 py-2.5 text-right font-medium sm:w-48 sm:px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {loading || items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                  {loading ? "Loading consultants…" : error ? "Consultants could not be loaded." : "No consultants match these filters."}
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const name = item.display_name || item.company || "Untitled draft";
                const isPublic = item.visibility === "public";
                const isPending = item.status === "pending";
                const created = item.created_at ? new Date(item.created_at).toLocaleDateString() : "—";
                const listing = (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium capitalize ${STATUS_CLASS[item.status] || "bg-white/5 text-slate-300"}`}>
                      {item.status || "Unknown"}
                    </span>
                    <span className="text-xs text-slate-400">{isPublic ? "Public" : "Private"}</span>
                  </div>
                );

                return (
                  <tr key={item.id} className="align-top transition-colors hover:bg-white/[0.025]">
                    <th scope="row" className="break-words px-3 py-3 font-normal sm:px-4">
                      <span className="block font-semibold text-slate-100">{name}</span>
                      {item.display_name && item.company && item.company !== name && (
                        <span className="block text-xs text-slate-300">{item.company}</span>
                      )}
                      {(item.headline || item.location) && (
                        <span className="mt-0.5 block text-xs text-slate-400">
                          {[item.headline, item.location].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {isPending && item.contact_email && (
                        <span className="mt-0.5 block text-xs text-slate-400">{item.contact_email}</span>
                      )}
                      <div className="mt-2 md:hidden">{listing}</div>
                    </th>
                    <td className="hidden px-3 py-3 md:table-cell">{listing}</td>
                    <td className="hidden px-3 py-3 text-xs leading-5 text-slate-400 lg:table-cell">
                      <div>{created}</div>
                      <div>{item.view_count ?? 0} views</div>
                    </td>
                    <td className="px-3 py-2 text-right sm:px-4">
                      {isPending && (
                        <div className="flex flex-wrap justify-end gap-x-1">
                          <button type="button" disabled={!!busyRow} onClick={() => updateStatus(item, "approved")} className={`${ACTION_CLASS} gap-1 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20`}>
                            <Check size={14} aria-hidden="true" className="hidden sm:block" />
                            Approve
                          </button>
                          <button type="button" disabled={!!busyRow} onClick={() => confirmRejection(item)} className={`${ACTION_CLASS} text-rose-200 hover:bg-rose-400/10`}>
                            Reject
                          </button>
                        </div>
                      )}
                      <details className="group mt-0.5">
                        <summary className="ml-auto w-fit cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/5">
                          {busyRow === item.id ? "Saving…" : "Manage"}
                        </summary>
                        <div className="mt-1 space-y-1 rounded-lg border border-white/10 bg-slate-900 p-1.5 text-left">
                          <a
                            href={isPublic ? consultantPublicPath(item) : `/consultants/${item.id}/edit`}
                            target="_blank"
                            rel="noreferrer"
                            className={`${ACTION_CLASS} w-full justify-start text-sky-200 hover:bg-white/5`}
                          >
                            {isPublic ? "View profile" : "Open draft"}
                          </a>
                          <button type="button" disabled={!!busyRow} onClick={() => startEdit(item)} className={`${ACTION_CLASS} w-full justify-start text-slate-200 hover:bg-white/5`}>
                            Edit listing
                          </button>
                          <button type="button" disabled={!!busyRow} onClick={() => toggleVisibility(item)} className={`${ACTION_CLASS} w-full justify-start text-slate-200 hover:bg-white/5`}>
                            {isPublic ? "Make private" : "Make public"}
                          </button>
                          {!isPending && (
                            <button type="button" disabled={!!busyRow} onClick={() => updateStatus(item, "pending", item.reviewer_notes || "")} className={`${ACTION_CLASS} w-full justify-start text-slate-200 hover:bg-white/5`}>
                              Return to review
                            </button>
                          )}
                          <div className="space-y-1 border-t border-white/10 px-2 pt-2 pb-1 text-xs text-slate-400">
                            <label className="flex min-h-8 items-center gap-2 text-slate-200">
                              <input type="checkbox" checked={!!item.invite_email} disabled={!!busyRow} onChange={() => toggleInviteEmail(item)} />
                              Invite email sent
                            </label>
                            <p>{item.claimed_by ? "Claimed" : "Unclaimed"}</p>
                            <p className="lg:hidden">{created} · {item.view_count ?? 0} views</p>
                            <p className="break-all">ID · {item.id}</p>
                            {item.reviewer_notes && <p className="break-words">Review notes · {item.reviewer_notes}</p>}
                          </div>
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <CreatorProvisioningPanel onCreated={refreshList} />

      <dialog
        ref={rejectionDialog}
        aria-labelledby="reject-consultant-title"
        className="m-auto w-11/12 max-w-md rounded-xl border border-white/10 bg-slate-900 p-5 text-slate-100 shadow-xl backdrop:bg-black/65"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const notes = new FormData(event.currentTarget).get("notes");
            rejectionDialog.current.close();
            updateStatus(rejectionItem, "rejected", notes);
          }}
        >
          <h2 id="reject-consultant-title" className="break-words text-lg font-semibold">
            Reject {rejectionItem?.display_name || rejectionItem?.company || "consultant"}
          </h2>
          <label className="block space-y-2 text-sm text-slate-300">
            Reviewer notes (optional, included in the rejection email)
            <textarea name="notes" rows={3} className="block w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-slate-100" />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => rejectionDialog.current.close()} className={`${ACTION_CLASS} hover:bg-white/10`}>Cancel</button>
            <button type="submit" className={`${ACTION_CLASS} bg-rose-300 text-slate-950 hover:bg-rose-200`}>Reject consultant</button>
          </div>
        </form>
      </dialog>

      {/* Modal overlay for the form */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-3 pt-4 sm:items-center sm:p-6"
          aria-modal="true"
          aria-labelledby="consultant-edit-title"
          role="dialog"
        >
          <div
            className="
              w-full max-w-3xl
              rounded-2xl border border-white/10 bg-slate-900 shadow-xl
              p-4 sm:p-5
              max-h-[calc(100dvh-1rem)] overflow-y-auto
              sm:max-h-[90vh]
            "
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="consultant-edit-title" className="text-base font-semibold text-slate-200">
                {editing?.id ? "Edit consultant" : "Create draft"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800/80 text-lg leading-none text-slate-200 hover:bg-slate-700"
                aria-label="Close"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="mt-4 space-y-6">
              {error && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
              {message && <p role="status" className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-200">{message}</p>}
              {/* No mandatory fields; all inputs optional */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Text label="Company" value={form.company} onChange={(v) => setField("company", v)} />
                <Text label="Location" value={form.location} onChange={(v) => setField("location", v)} />
                <Select label="Country" value={form.country_code} onChange={(v) => setField("country_code", v)} options={[{ value: "", label: "Select a country" }, ...COUNTRY_OPTIONS]} />
                <Select label="Global region" value={form.global_region} onChange={(v) => setField("global_region", v)} options={[{ value: "", label: "Select a region" }, ...GLOBAL_REGION_OPTIONS]} />
                <Text label="Contact email" type="email" value={form.contact_email} onChange={(v) => setField("contact_email", v)} />
                <Text label="Phone" value={form.phone} onChange={(v) => setField("phone", v)} />
                <Text label="Display name" value={form.display_name} onChange={(v) => setField("display_name", v)} />
                <Text label="Headline" value={form.headline} onChange={(v) => setField("headline", v)} />
                <TextArea label="Bio" value={form.bio} onChange={(v) => setField("bio", v)} />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Text label="LinkedIn URL" value={form.linkedin_url} onChange={(v) => setField("linkedin_url", v)} />
                <Text label="Facebook URL" value={form.facebook_url} onChange={(v) => setField("facebook_url", v)} />
                <Text label="Twitter/X URL" value={form.twitter_url} onChange={(v) => setField("twitter_url", v)} />
                <Text label="Instagram URL" value={form.instagram_url} onChange={(v) => setField("instagram_url", v)} />
              </div>

              <div className="space-y-3 rounded-xl border border-white/10 bg-slate-800/30 p-4">
                <p className="text-sm font-medium text-slate-200">Brand logo</p>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-slate-900/60">
                    {form.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.logo_url} alt="Consultant logo" className="h-20 w-20 object-contain" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">No logo</div>
                    )}
                  </div>
                  <div className="flex-1 space-y-3">
                    <Text
                      label="Logo URL"
                      value={form.logo_url}
                      onChange={(v) => setField("logo_url", v)}
                      type="url"
                    />
                    <div>
                      <label className="block text-xs text-slate-400">Upload logo (PNG, JPG, WEBP, max 300 KB)</label>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleLogoFile(e.target.files?.[0])}
                        disabled={busyLogo || !editing?.id}
                        className="mt-1 block w-full text-xs text-slate-200 file:mr-3 file:rounded file:border file:border-white/20 file:bg-white/10 file:px-2 file:py-1 file:text-xs file:text-slate-100"
                      />
                      {!editing?.id ? (
                        <p className="mt-1 text-xs text-amber-300">Save draft first to enable file upload.</p>
                      ) : null}
                      {busyLogo ? <p className="mt-1 text-xs text-slate-400">Uploading...</p> : null}
                    </div>
                    {form.logo_url ? (
                      <button
                        type="button"
                        onClick={clearLogo}
                        className="rounded bg-slate-700/50 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                      >
                        Remove logo
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Text label="ABN" value={form.abn} onChange={(v) => setField("abn", v)} />
                <Text label="ACN" value={form.acn} onChange={(v) => setField("acn", v)} />
                <Checkbox label="Is trainer" checked={form.is_trainer} onChange={(v) => setField("is_trainer", v)} />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Select
                  label="Provider kind"
                  value={form.provider_kind}
                  onChange={(v) => setField("provider_kind", v)}
                  options={[
                    { value: "both", label: "Both" },
                    { value: "training", label: "Training" },
                    { value: "consulting", label: "Consulting" },
                  ]}
                />
                <Select
                  label="Visibility"
                  value={form.visibility}
                  onChange={(v) => setField("visibility", v)}
                  options={[
                    { value: "private", label: "Private (hidden)" },
                    { value: "public", label: "Public (visible)" },
                  ]}
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={save}
                  className="rounded bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20 disabled:opacity-50"
                >
                  {saving ? "Saving…" : editing?.id ? "Save changes" : "Create draft"}
                </button>
                <button
                  type="button"
                  onClick={() => setForm(initial)}
                  className="rounded bg-slate-700/50 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </section>
  );
}

function Text({ label, value, onChange, type = "text" }) {
  return (
    <label className="space-y-1">
      <span className="block text-xs text-slate-400">{label}</span>
      <input
        type={type}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded border border-white/10 bg-slate-900/50 px-3 py-2 text-sm text-white outline-none focus:border-white/20"
      />
    </label>
  );
}
function TextArea({ label, value, onChange }) {
  return (
    <label className="space-y-1">
      <span className="block text-xs text-slate-400">{label}</span>
      <textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        className="w-full rounded border border-white/10 bg-slate-900/50 px-3 py-2 text-sm text-white outline-none focus:border-white/20"
      />
    </label>
  );
}
function Checkbox({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-200">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
function Select({ label, value, onChange, options }) {
  return (
    <label className="space-y-1">
      <span className="block text-xs text-slate-400">{label}</span>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded border border-white/10 bg-slate-900/50 px-3 py-2 text-sm text-white outline-none focus:border-white/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

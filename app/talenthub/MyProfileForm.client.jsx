"use client";

import { useEffect, useState } from "react";
import styles from "./talent.module.css";
import TalentDialog from "./TalentDialog.client";
import { Eye, RefreshCw } from "lucide-react";
import { generateTalentIdentity, getNextTalentIdentity, getTalentAliasParts } from "@/lib/talentAliases";
import { TALENT_AVATAR_BACKGROUNDS } from "@/lib/talentAvatarConfig";
import { TALENT_OPPORTUNITY_STATUSES } from "@/lib/talentOpportunityStatuses";
import MarketToggle from "@/app/components/MarketToggle.client";
import TalentAvatar from "./TalentAvatar.client";

function FieldShell({ label, hint, children }) {
  return (
    <label className="block space-y-2">
      <div>
        <div className="text-sm font-semibold text-white">{label}</div>
        {hint ? <div className="mt-1 text-xs text-slate-400">{hint}</div> : null}
      </div>
      {children}
    </label>
  );
}

function inputClasses() {
  return "w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40 focus:ring-2 focus:ring-cyan-300/20";
}

function textareaClasses() {
  return `${inputClasses()} min-h-[132px] resize-y`;
}

function groupedRoleOptions(roleOptions) {
  const grouped = new Map();

  for (const option of roleOptions || []) {
    const key = option.groupName || "Other roles";
    const current = grouped.get(key) || [];
    current.push(option);
    grouped.set(key, current);
  }

  return Array.from(grouped.entries());
}

function createEmptyExperience(position = 0) {
  return {
    id: `new-${position}-${Date.now()}`,
    roleTitle: "",
    company: "",
    description: "",
    location: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
    achievementsText: "",
    position,
  };
}

function createProfileIdentity(initialProfile) {
  const alias = initialProfile.talentAlias;
  const generatedIdentity = alias ? null : generateTalentIdentity();
  const aliasParts = alias ? getTalentAliasParts(alias) : generatedIdentity;

  return {
    ...initialProfile,
    talentAlias: alias || generatedIdentity.alias,
    aliasDescriptor: aliasParts?.descriptor || initialProfile.aliasDescriptor || "",
    aliasAnimal: aliasParts?.animal || initialProfile.aliasAnimal || "",
  };
}

export default function MyProfileForm({ initialProfile, roleOptions, workingRightsOptions, market, onSave, onDelete, onPreview, canManageTestProfile = false, profileEndpoint = "/api/workers/me/profile", title = "My Profile" }) {
  const [profile, setProfile] = useState(() => createProfileIdentity(initialProfile));
  const [saving, setSaving] = useState(false);
  const [aliasChangeVersion, setAliasChangeVersion] = useState(0);
  const [isAliasPreviewAnimating, setIsAliasPreviewAnimating] = useState(false);
  const [status, setStatus] = useState(null);
  const [specialisationMarket, setSpecialisationMarket] = useState(market);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSpecialisationMarket(market);
  }, [market]);

  useEffect(() => {
    if (!isAliasPreviewAnimating) return undefined;

    const timeout = window.setTimeout(() => setIsAliasPreviewAnimating(false), 700);
    return () => window.clearTimeout(timeout);
  }, [isAliasPreviewAnimating, aliasChangeVersion]);

  function updateField(field, value) {
    setStatus(null);
    setProfile((current) => ({ ...current, [field]: value }));
  }

  const visibleRoleOptions = (roleOptions || []).filter(
    (option) => specialisationMarket === "both" || option.market === specialisationMarket
  );

  function toggleRole(roleId) {
    setStatus(null);
    setProfile((current) => {
      const nextIds = current.roleCategoryIds.includes(roleId)
        ? current.roleCategoryIds.filter((id) => id !== roleId)
        : [...current.roleCategoryIds, roleId];
      return { ...current, roleCategoryIds: nextIds };
    });
  }

  function updateExperience(index, field, value) {
    setStatus(null);
    setProfile((current) => ({
      ...current,
      experiences: current.experiences.map((experience, experienceIndex) =>
        experienceIndex === index ? { ...experience, [field]: value } : experience
      ),
    }));
  }

  function addExperience() {
    setStatus(null);
    setProfile((current) => ({
      ...current,
      experiences: [...current.experiences, createEmptyExperience(current.experiences.length)],
    }));
  }

  function removeExperience(index) {
    setStatus(null);
    setProfile((current) => ({
      ...current,
      experiences: current.experiences.filter((_, experienceIndex) => experienceIndex !== index),
    }));
  }

  async function handleSave() {
    setSaving(true);
    setStatus(null);

    try {
      const res = await fetch(profileEndpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save profile.");
      }

      const savedProfile = data?.profile || profile;
      setProfile({ ...savedProfile, originalExample: initialProfile.originalExample });
      if (onSave) {
        await onSave(savedProfile);
      }
      setStatus({ ok: true, msg: savedProfile.visibility === "public"
        ? "Saved to the public directory." : "Saved privately." });
    } catch (error) {
      setStatus({ ok: false, msg: error?.message || "Failed to save profile." });
    } finally {
      setSaving(false);
    }
  }

  function regenerateTalentAlias() {
    setProfile((current) => {
      const nextIdentity = getNextTalentIdentity(current.talentAlias);
      return {
        ...current,
        talentAlias: nextIdentity.alias,
        aliasDescriptor: nextIdentity.descriptor,
        aliasAnimal: nextIdentity.animal,
      };
    });
    setAliasChangeVersion((current) => current + 1);
    setIsAliasPreviewAnimating(true);
    setStatus({ ok: true, msg: "New Talent Alias selected. Save to keep it." });
  }

  async function deleteProfile() {
    if (deleteConfirmation !== "DELETE" || deleting) return;
    setDeleting(true);
    setStatus(null);
    try {
      const response = await fetch(profileEndpoint, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Unable to delete Talent Hub profile.");
      setDeleteModalOpen(false);
      setDeleteConfirmation("");
      await onDelete?.();
    } catch (error) {
      setStatus({ ok: false, msg: error?.message || "Unable to delete Talent Hub profile." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className={styles.workspace}>
      <div className="border-b border-white/10 pb-6">
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-300">
          Employers see your alias. Leave your name and contact details out of your public profile if you want to stay anonymous.
        </p>
      </div>

      <div className="mt-6 grid min-w-0 gap-6 min-[1120px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Core profile</div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <div className="space-y-2" role="group" aria-labelledby="talent-alias-label">
                  <div>
                    <div id="talent-alias-label" className="text-sm font-semibold text-white">Talent Alias</div>
                    <div className="mt-1 text-xs text-slate-400">Try another name or choose a background colour.</div>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-cyan-300/25 bg-cyan-400/[0.08] px-4 py-3 sm:flex-nowrap sm:justify-between">
                    <div key={aliasChangeVersion} className={isAliasPreviewAnimating ? "animate-pulse" : ""} aria-live="polite">
                      <TalentAvatar animal={profile.aliasAnimal} descriptor={profile.aliasDescriptor} alias={profile.talentAlias} background={profile.avatarBackground} size="md" />
                    </div>
                    <div className="min-w-0 flex-1 basis-32 sm:basis-auto">
                      <span key={`${profile.talentAlias}-${aliasChangeVersion}`} className={`block break-words text-lg font-semibold text-cyan-50 ${isAliasPreviewAnimating ? "animate-pulse" : ""}`} aria-live="polite">
                        {profile.talentAlias}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={regenerateTalentAlias}
                      className="inline-flex shrink-0 items-center gap-2 rounded-full border border-cyan-300/30 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/10"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      Regenerate
                    </button>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-semibold text-slate-300">Avatar background</span>
                    {TALENT_AVATAR_BACKGROUNDS.map((background) => {
                      const selected = profile.avatarBackground === background.id;
                      return (
                        <button
                          key={background.id}
                          type="button"
                          onClick={() => updateField("avatarBackground", background.id)}
                          aria-label={`Use ${background.label} avatar background`}
                          aria-pressed={selected}
                          title={background.label}
                          className={`h-8 w-8 rounded-full border-2 transition focus:outline-none focus:ring-2 focus:ring-cyan-300/50 ${selected ? "scale-110 border-cyan-100 ring-2 ring-cyan-300/50" : "border-white/20 hover:scale-105 hover:border-white/70"}`}
                          style={{ backgroundColor: background.color }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
              <FieldShell label="Headline" hint="Describe your role and what you’re looking for.">
                <input className={inputClasses()} value={profile.headline} onChange={(event) => updateField("headline", event.target.value)} placeholder="Senior mine planner open to contract work" />
              </FieldShell>
              <FieldShell label="Location" hint="Primary working location or home base.">
                <input className={inputClasses()} value={profile.location} onChange={(event) => updateField("location", event.target.value)} placeholder="Perth, WA" />
              </FieldShell>
              <FieldShell label="Visibility" hint="Controls whether the profile can be shown publicly.">
                <select className={inputClasses()} value={profile.visibility} onChange={(event) => updateField("visibility", event.target.value)}>
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </FieldShell>
              <div className="md:col-span-2">
                <fieldset>
                  <legend className="text-sm font-semibold text-white">Opportunity status</legend>
                  <p className="mt-1 text-xs text-slate-400">Signals how open you are to hearing about work.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {TALENT_OPPORTUNITY_STATUSES.map((opportunityStatus) => {
                      const selected = profile.opportunityStatus === opportunityStatus.value;
                      return (
                        <button
                          key={opportunityStatus.value}
                          type="button"
                          onClick={() => updateField("opportunityStatus", opportunityStatus.value)}
                          aria-pressed={selected}
                          className={`min-h-24 rounded-2xl border px-4 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-cyan-300/40 ${selected ? "border-cyan-300/55 bg-cyan-400/15 text-cyan-50 shadow-[0_12px_32px_-20px_rgba(34,211,238,0.9)]" : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20 hover:bg-white/[0.06]"}`}
                        >
                          <span className="block text-sm font-semibold">{opportunityStatus.label}</span>
                          <span className={`mt-1 block text-xs leading-5 ${selected ? "text-cyan-100/85" : "text-slate-400"}`}>{opportunityStatus.description}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
              <div className="md:col-span-2">
                <FieldShell label="Bio" hint="The first 240 characters appear on your profile.">
                  <textarea className={textareaClasses()} value={profile.bio} onChange={(event) => updateField("bio", event.target.value)} placeholder="Summarise experience, strengths, sector exposure, and the type of roles you want next." />
                </FieldShell>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Availability</div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <FieldShell label="Immediate start">
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100">
                  <input
                    id="available-now"
                    type="checkbox"
                    checked={profile.availableNow}
                    onChange={(event) => updateField("availableNow", event.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300 focus:ring-cyan-300/30"
                  />
                  <span>Available now</span>
                </div>
              </FieldShell>
              <FieldShell label="Available from" hint="Choose a date if you need notice.">
                <input
                  type="date"
                  className={inputClasses()}
                  value={profile.availableFrom}
                  onChange={(event) => updateField("availableFrom", event.target.value)}
                  disabled={profile.availableNow}
                />
              </FieldShell>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Experience</div>
            <div className="mt-5 space-y-5">
              {profile.experiences.map((experience, index) => (
                <article key={experience.id || index} className="rounded-2xl border border-white/10 bg-black/15 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-white">Experience #{index + 1}</div>
                    <button
                      type="button"
                      onClick={() => removeExperience(index)}
                      className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-300 transition hover:bg-white/5"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <FieldShell label="Role title">
                      <input className={inputClasses()} value={experience.roleTitle} onChange={(event) => updateExperience(index, "roleTitle", event.target.value)} placeholder="Senior geologist" />
                    </FieldShell>
                    <FieldShell label="Company">
                      <input className={inputClasses()} value={experience.company} onChange={(event) => updateExperience(index, "company", event.target.value)} placeholder="MineralCo" />
                    </FieldShell>
                    <FieldShell label="Location">
                      <input className={inputClasses()} value={experience.location} onChange={(event) => updateExperience(index, "location", event.target.value)} placeholder="Pilbara, WA" />
                    </FieldShell>
                    <FieldShell label="Start date">
                      <input type="date" className={inputClasses()} value={experience.startDate} onChange={(event) => updateExperience(index, "startDate", event.target.value)} />
                    </FieldShell>
                    <FieldShell label="End date">
                      <input type="date" className={inputClasses()} value={experience.endDate} onChange={(event) => updateExperience(index, "endDate", event.target.value)} disabled={experience.isCurrent} />
                    </FieldShell>
                    <FieldShell label="Current role">
                      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100">
                        <input
                          id={`experience-current-${index}`}
                          type="checkbox"
                          checked={experience.isCurrent}
                          onChange={(event) => updateExperience(index, "isCurrent", event.target.checked)}
                          className="h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300 focus:ring-cyan-300/30"
                        />
                        <span>This is my current role</span>
                      </div>
                    </FieldShell>
                    <div className="md:col-span-2">
                      <FieldShell label="Description">
                        <textarea className={textareaClasses()} value={experience.description} onChange={(event) => updateExperience(index, "description", event.target.value)} placeholder="Key responsibilities, environment, and impact." />
                      </FieldShell>
                    </div>
                    <div className="md:col-span-2">
                      <FieldShell label="Achievements" hint="Put each achievement on its own line.">
                        <textarea className={textareaClasses()} value={experience.achievementsText} onChange={(event) => updateExperience(index, "achievementsText", event.target.value)} placeholder={"Improved recovery by 8%\nLed shutdown planning for three sites"} />
                      </FieldShell>
                    </div>
                  </div>
                </article>
              ))}

              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center rounded-full border border-cyan-300/25 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/16"
              >
                Add experience
              </button>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Working rights</div>
            <div className="mt-5 space-y-3">
              <FieldShell label="Working rights category" hint="Tell employers where you’re eligible to work.">
                <select
                  className={inputClasses()}
                  value={profile.workingRightsSlug}
                  onChange={(event) => updateField("workingRightsSlug", event.target.value)}
                >
                  <option value="">Select working rights</option>
                  {(workingRightsOptions || []).map((option) => (
                    <option key={option.slug} value={option.slug}>{option.name}</option>
                  ))}
                </select>
              </FieldShell>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Specialisations</div>
                <p className="mt-2 text-sm leading-6 text-slate-400">Choose the skills you’d like employers to find you for.</p>
              </div>
              <MarketToggle market={specialisationMarket} onMarketChange={setSpecialisationMarket} />
            </div>
            <div className="mt-5 space-y-5">
              {groupedRoleOptions(visibleRoleOptions).map(([groupName, options]) => (
                <details
                  key={groupName}
                  open={options.some((option) => profile.roleCategoryIds.includes(option.id))}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-black/15"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-left marker:hidden transition hover:bg-white/[0.03]">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{groupName}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        {options.filter((option) => profile.roleCategoryIds.includes(option.id)).length} selected
                      </div>
                    </div>
                    <span className="text-lg text-slate-400 transition group-open:rotate-180">⌄</span>
                  </summary>

                  <div className="grid gap-3 border-t border-white/10 px-4 py-4">
                    {options.map((option) => {
                      const checked = profile.roleCategoryIds.includes(option.id);
                      return (
                        <label key={option.id} className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-sm transition ${checked ? "border-cyan-300/35 bg-cyan-400/10 text-cyan-50" : "border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.05]"}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRole(option.id)}
                            className="mt-0.5 h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300 focus:ring-cyan-300/30"
                          />
                          <span className="min-w-0">
                            <span className="block font-medium">{option.name}</span>
                            {option.description ? <span className="mt-1 block text-xs text-slate-400">{option.description}</span> : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.08] p-5">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-100">Before you publish</div>
            <ul className="mt-4 list-disc space-y-2 pl-4 text-sm leading-6 text-slate-300">
              <li>Highlight the equipment, projects or sites you know best.</li>
              <li>Check your availability and the roles in your preview.</li>
              <li>Choose private to keep your profile out of search while you work on it.</li>
            </ul>
          </section>

          {canManageTestProfile ? (
            <section className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] p-5">
              <div className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-100">Administrator</div>
              <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(profile.isTestProfile)}
                  onChange={(event) => updateField("isTestProfile", event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 bg-slate-950 text-amber-300 focus:ring-amber-300/30"
                />
                <span>
                  <span className="block font-semibold text-amber-100">Test profile</span>
                  <span className="mt-1 block leading-6 text-slate-400">Test profiles display an Example label and cannot receive requests. Original examples always keep the label.</span>
                </span>
              </label>
            </section>
          ) : null}

          {onDelete ? (
            <section className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.07] p-5">
              <div className="text-sm font-semibold uppercase tracking-[0.18em] text-rose-100">Delete Talent Hub profile</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">This removes your public card, profile details, specialisations, experience, availability, and private resumes. Existing connection requests and conversations remain available to both people.</p>
              <button type="button" onClick={() => { setStatus(null); setDeleteModalOpen(true); }} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-300/35 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20">
                Delete profile
              </button>
            </section>
          ) : null}
        </div>
      </div>

      <div className={styles.saveBar}>
        <span role={status && !status.ok ? "alert" : "status"}>
          {status?.msg || (profile.visibility === "public" ? "Public when saved" : "Private profile")}
        </span>
        <button type="button" className={styles.secondary} onClick={() => onPreview(profile)}>
          <Eye size={17} aria-hidden="true" />Preview
        </button>
        <button type="button" onClick={handleSave} disabled={saving} className={styles.primary}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </div>

      {deleteModalOpen ? (
        <TalentDialog compact title="Delete Talent Hub profile?" onClose={() => {
          if (!deleting) { setDeleteModalOpen(false); setDeleteConfirmation(""); }
        }}>
            {status && !status.ok && <p role="alert" className="text-sm text-rose-200">{status.msg}</p>}
            <p className="text-sm leading-6 text-slate-300">Your card and profile data will be removed immediately. Your account and existing connection conversations will remain.</p>
            <label className="mt-5 block text-sm font-semibold text-white">
              Type DELETE to confirm
              <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} className={`${inputClasses()} mt-2`} autoComplete="off" disabled={deleting} />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => { setDeleteModalOpen(false); setDeleteConfirmation(""); }} disabled={deleting} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/5">Cancel</button>
              <button type="button" onClick={deleteProfile} disabled={deleteConfirmation !== "DELETE" || deleting} className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50">{deleting ? "Deleting..." : "Delete profile"}</button>
            </div>
        </TalentDialog>
      ) : null}
    </section>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { consultantPublicPath } from "@/lib/consultantUrls";
import {
  COUNTRY_OPTIONS,
  getGlobalRegionForCountry,
  isValidCountryCode,
} from "@/lib/geoOptions";

const MARKET_FOCUS_OPTIONS = [
  { value: "mining", label: "Mining" },
  { value: "oil_gas", label: "Oil & Gas" },
  { value: "both", label: "Both" },
];

function normaliseMarketFocus(value) {
  const v = String(value || "").toLowerCase();
  if (v === "oil_gas" || v === "oil-gas") return "oil_gas";
  if (v === "both") return "both";
  return "mining";
}

function marketFocusFromMetadata(metadata) {
  const m = metadata && typeof metadata === "object" ? metadata : {};
  const direct = normaliseMarketFocus(m.market_focus || m.market || "");
  if (direct !== "mining" || m.market_focus || m.market) return direct;

  const legacy = String(m.services_markets || "").toLowerCase();
  if (legacy.includes("both")) return "both";
  if (legacy.includes("oil_gas") || legacy.includes("oil-gas") || legacy.includes("oil")) return "oil_gas";
  return "mining";
}

const MAX_LOGO_BYTES = 300_000;
const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

export default function EditConsultantForm({ consultant }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const publicPath = consultantPublicPath(consultant);

  const originalCompany = useRef(consultant.company?.trim() || "");

  const [form, setForm] = useState({
    display_name: consultant.display_name ?? "",
    headline: consultant.headline ?? "",
    company: (consultant.company && consultant.company.trim())
      ? consultant.company
      : (consultant.display_name ?? ""),
    location: consultant.location ?? "",
    country_code: consultant.country_code ?? "",
    contact_email: consultant.contact_email ?? "",
    website_url: consultant.website_url ?? "",
    bio: consultant.bio ?? "",
    linkedin_url: consultant.linkedin_url ?? "",
    facebook_url: consultant.facebook_url ?? "",
    twitter_url: consultant.twitter_url ?? "",
    instagram_url: consultant.instagram_url ?? "",
    place_id: consultant.place_id ?? "",
    market_focus: marketFocusFromMetadata(consultant.metadata),
  });

  // If there was no original company value, keep company in sync with display_name edits.
  useEffect(() => {
    if (!originalCompany.current) {
      setForm((prev) => ({
        ...prev,
        company: prev.display_name || "",
      }));
    }
  }, [form.display_name]);

  const initialLogo = consultant?.metadata?.logo ?? { url: "", path: "", mime: "" };
  const [logo, setLogo] = useState(initialLogo);
  const [busyLogo, setBusyLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [fieldError, setFieldError] = useState({ field: "", text: "" });

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    if (fieldError.field === field) setFieldError({ field: "", text: "" });
  };

  function showFieldError(field, text) {
    setFieldError({ field, text });
    setMessage({ type: "error", text });
    toast.error(text, { id: "consultant-profile-save" });
    requestAnimationFrame(() => {
      const input = document.getElementById(`consultant-${field}`);
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      input?.focus({ preventScroll: true });
    });
  }

  function isValidSocialUrl(network, value) {
    const v = String(value || "").trim();
    if (!v) return true;
    if (!/^https:\/\//i.test(v)) return false;
    const patterns = {
      linkedin: /^https:\/\/([a-z0-9-]+\.)*linkedin\.com\/.+/i,
      facebook: /^https:\/\/([a-z0-9-]+\.)*facebook\.com\/.+/i,
      twitter: /^https:\/\/([a-z0-9-]+\.)*(twitter\.com|x\.com)\/.+/i,
      instagram: /^https:\/\/([a-z0-9-]+\.)*instagram\.com\/.+/i,
    };
    return patterns[network].test(v);
  }

  function isValidWebsiteUrl(value) {
    const v = String(value || "").trim();
    if (!v) return true;
    return /^https:\/\//i.test(v);
  }

  async function handleLogoFile(file) {
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setMessage({ type: "error", text: "Logo must be PNG, JPG, or WEBP." });
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setMessage({ type: "error", text: "Logo too large (max ~300 KB)." });
      return;
    }
    setBusyLogo(true);
    setMessage({ type: "", text: "" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/consultants/${consultant.id}/logo/upload`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Upload failed");
      setLogo({ url: data.publicUrl, path: data.path, mime: data.mime });
    } catch (e) {
      setMessage({ type: "error", text: e.message || "Upload failed." });
    } finally {
      setBusyLogo(false);
    }
  }

  async function removeLogo() {
    if (logo?.path) {
      try {
        await fetch(`/api/consultants/${consultant.id}/portfolio/delete-file`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: logo.path }),
        });
      } catch {}
    }
    setLogo({ url: "", path: "", mime: "" });
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });
    setFieldError({ field: "", text: "" });

    // Social validation (unchanged)
    for (const [net, key] of [
      ["linkedin", "linkedin_url"],
      ["facebook", "facebook_url"],
      ["twitter", "twitter_url"],
      ["instagram", "instagram_url"],
    ]) {
      const val = form[key];
      if (val && !isValidSocialUrl(net, val)) {
        showFieldError(key, `${net[0].toUpperCase() + net.slice(1)} URL must be a full https URL.`);
        setSaving(false);
        return;
      }
    }

    const placeId = String(form.place_id || "").trim();
    const countryCode = String(form.country_code || "").trim().toUpperCase();
    const globalRegion = getGlobalRegionForCountry(countryCode);
    if (form.website_url && !isValidWebsiteUrl(form.website_url)) {
      showFieldError("website_url", "Website URL must be a full https URL.");
      setSaving(false);
      return;
    }

    if (!isValidCountryCode(countryCode)) {
      showFieldError("country_code", "Select a valid country.");
      setSaving(false);
      return;
    }

    if (placeId && placeId.length < 10) {
      showFieldError("place_id", "Place ID looks too short. Paste the full ID (e.g. starting with ChIJ...). Leave blank if unsure.");
      setSaving(false);
      return;
    }

    // Ensure company auto-fills if blank
    const displayNameTrimmed = form.display_name.trim();
    const companyFinal = (form.company && form.company.trim())
      ? form.company.trim()
      : displayNameTrimmed;

    const payload = {
      display_name: displayNameTrimmed,
      headline: form.headline.trim(),
      company: companyFinal,
      location: form.location.trim(),
      country_code: countryCode || null,
      global_region: globalRegion || null,
      contact_email: form.contact_email.trim(),
      website_url: form.website_url.trim() || null,
      bio: form.bio.trim(),
      linkedin_url: form.linkedin_url.trim() || null,
      facebook_url: form.facebook_url.trim() || null,
      twitter_url: form.twitter_url.trim() || null,
      instagram_url: form.instagram_url.trim() || null,
      place_id: placeId || null,
      provider_kind: "both",
      profile_type: consultant.profile_type || "consultant",
      metadata: {
        ...(consultant.metadata || {}),
        market_focus: form.market_focus || "mining",
        services_markets: form.market_focus || "mining",
        logo: logo?.url ? { url: logo.url, path: logo.path, mime: logo.mime } : null,
      },
    };

    const { error } = await sb.from("consultants").update(payload).eq("id", consultant.id);
    if (error) {
      const message = error.message || "Update failed.";
      setMessage({ type: "error", text: message });
      toast.error(message, { id: "consultant-profile-save" });
      setSaving(false);
      return;
    }

    const isPublicProfile = consultant.visibility === "public";
    setMessage({
      type: "success",
      text: isPublicProfile ? "Profile updated. Redirecting…" : "Profile draft saved.",
    });
    toast.success(isPublicProfile ? "Profile updated." : "Profile draft saved.", { id: "consultant-profile-save" });
    setSaving(false);
    setTimeout(() => {
      if (isPublicProfile) {
        router.replace(publicPath);
        router.refresh();
      }
    }, 900);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Core details & logo */}
      <section className="rounded-3xl border border-white/12 bg-white/[0.05] p-6 shadow-sm ring-1 ring-white/10 space-y-6">
        <header className="space-y-1">
          <h2 className="text-lg font-semibold text-white">Core profile details</h2>
          <p className="text-xs text-slate-400">
            Name, headline, contact and brand identity. These define the public top of your profile.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Public provider name" value={form.display_name} onChange={handleChange("display_name")} required hint="This is the name people see on your public YouMine profile. Use your own name or your business name." />
          <Field label="Headline" value={form.headline} onChange={handleChange("headline")} hint="A one-line description shown below your provider name. Example: Mining engineering and life-of-mine planning support." />
          <div className="md:col-span-1">
            <SelectField
              label="Market focus"
              value={form.market_focus}
              onChange={handleChange("market_focus")}
              options={MARKET_FOCUS_OPTIONS}
              placeholder="Select market focus"
              hint="Controls whether this profile is tagged as Mining, Oil & Gas, or Both."
            />
          </div>
          <Field label="Location" value={form.location} onChange={handleChange("location")} />
          <SelectField
            label="Country"
            value={form.country_code}
            onChange={handleChange("country_code")}
            options={COUNTRY_OPTIONS}
            placeholder="Select a country"
            id="consultant-country_code"
            error={fieldError.field === "country_code" ? fieldError.text : ""}
          />
          <Field label="Public contact email" type="email" value={form.contact_email} onChange={handleChange("contact_email")} hint="Shown on your public profile after it is approved." />
          <Field
            label="Website"
            placeholder="https://your-site.example.com"
            value={form.website_url}
            onChange={handleChange("website_url")}
            id="consultant-website_url"
            error={fieldError.field === "website_url" ? fieldError.text : ""}
          />
          <div className="md:col-span-2">
            <Field
              label="Bio"
              as="textarea"
              rows={5}
              value={form.bio}
              onChange={handleChange("bio")}
              hint="A concise overview of your expertise. Supports multiple paragraphs."
            />
          </div>
        </div>

        {/* Logo sub-card (unchanged) */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-sm font-semibold text-slate-200">Brand logo</p>
          <div className="flex items-start gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
              {logo?.url ? (
                <img
                  src={logo.url}
                  alt={`${form.display_name || "Consultant"} logo`}
                  width={80}
                  height={80}
                  decoding="async"
                  loading="eager"
                  className="h-20 w-20 object-contain"
                />
              ) : (
                <div className="h-20 w-20 flex items-center justify-center text-xs text-slate-500">
                  No logo
                </div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <label className="block text-xs text-slate-300">
                  Upload logo (PNG, JPG, WEBP, ≤300 KB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleLogoFile(e.target.files?.[0])}
                  disabled={busyLogo}
                  className="mt-1 block w-full text-xs text-slate-200 file:mr-3 file:rounded-md file:border file:border-white/15 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:text-slate-100 hover:file:bg-white/15"
                />
                {busyLogo && <p className="mt-1 text-xs text-slate-400">Uploading…</p>}
              </div>
              {logo?.url ? (
                <button
                  type="button"
                  onClick={removeLogo}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-slate-100 hover:bg-white/15"
                >
                  Remove logo
                </button>
              ) : null}
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Tip: square background, 256–512 px, optimized &lt; 300 KB.
          </p>
        </div>
      </section>

      {/* Social links */}
      <section className="space-y-5 rounded-3xl border border-white/12 bg-white/[0.05] p-6 shadow-sm ring-1 ring-white/10">
        <header className="space-y-1">
          <h2 className="text-lg font-semibold text-white">Social presence</h2>
          <p className="text-xs text-slate-400">
            Optional links to verified social profiles. Paste full https URLs.
          </p>
        </header>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="LinkedIn"
            placeholder="https://www.linkedin.com/in/your-handle"
            value={form.linkedin_url}
            onChange={handleChange("linkedin_url")}
            id="consultant-linkedin_url"
            error={fieldError.field === "linkedin_url" ? fieldError.text : ""}
          />
          <Field
            label="Facebook"
            placeholder="https://www.facebook.com/your-page"
            value={form.facebook_url}
            onChange={handleChange("facebook_url")}
            id="consultant-facebook_url"
            error={fieldError.field === "facebook_url" ? fieldError.text : ""}
          />
          <Field
            label="Twitter/X"
            placeholder="https://x.com/your-handle"
            value={form.twitter_url}
            onChange={handleChange("twitter_url")}
            id="consultant-twitter_url"
            error={fieldError.field === "twitter_url" ? fieldError.text : ""}
          />
          <Field
            label="Instagram"
            placeholder="https://www.instagram.com/your-handle"
            value={form.instagram_url}
            onChange={handleChange("instagram_url")}
            id="consultant-instagram_url"
            error={fieldError.field === "instagram_url" ? fieldError.text : ""}
          />
        </div>
      </section>

      {/* Google listing */}
      <section className="space-y-5 rounded-3xl border border-white/12 bg-white/[0.05] p-6 shadow-sm ring-1 ring-white/10">
        <header className="space-y-1 flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm font-bold text-[#4285F4] shadow">
            G
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">Google business listing</h2>
            <p className="text-xs text-slate-400">
              Connect your Google Place ID to show map & ratings (optional).
            </p>
          </div>
        </header>
        <div className="grid gap-4 md:grid-cols-[2fr,1fr]">
          <Field
            label="Google Place ID"
            placeholder="ChIJN1t_tDeuEmsRUsoyG83frY4"
            value={form.place_id}
            onChange={handleChange("place_id")}
            hint="Paste the full Place ID. Leave blank if unsure."
            id="consultant-place_id"
            error={fieldError.field === "place_id" ? fieldError.text : ""}
          />
          <div className="self-end">
            <InfoPopover />
          </div>
        </div>
      </section>

      {/* Global action bar */}
      <div
        className="
          sticky bottom-4 z-10 flex items-center gap-3 rounded-2xl
          border border-white/15 bg-slate-900/70 px-4 py-3 backdrop-blur
          shadow-lg ring-1 ring-white/10
        "
      >
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-6 py-2 text-sm font-semibold text-white shadow disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.replace(publicPath)}
          className="inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-sky-300/60 hover:bg-sky-500/10"
        >
          Cancel
        </button>
        <div className="ml-auto min-w-0 text-right">
          {message.text ? (
            <p role="alert" className={`text-xs font-medium ${message.type === "success" ? "text-emerald-200" : "text-rose-200"}`}>
              {message.text}
            </p>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">Changes apply to all sections</span>
          )}
        </div>
      </div>
    </form>
  );
}

function InfoPopover() {
  return (
    <details className="group relative w-full">
      <summary className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/15">
        What’s a Place ID?
      </summary>
      <div className="absolute z-10 mt-2 w-80 rounded-xl border border-white/10 bg-slate-900/95 p-3 text-xs text-slate-200 shadow-xl backdrop-blur-md ring-1 ring-white/10">
        <p>
          A Place ID identifies your business on Google Maps (e.g.{" "}
          <code className="text-slate-100">ChIJN1t_tDeuEmsRUsoyG83frY4</code>).
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>
            Docs:{" "}
            <a
              href="https://developers.google.com/maps/documentation/places/web-service/place-id"
              target="_blank"
              className="text-sky-300 underline"
            >
              Place ID
            </a>
          </li>
          <li>
            Find:{" "}
            <a
              href="https://developers.google.com/maps/documentation/javascript/place-id#find-id"
              target="_blank"
              className="text-sky-300 underline"
            >
              Lookup tool
            </a>
          </li>
        </ul>
        <p className="mt-2 text-slate-400">Leave blank if you don’t have it yet.</p>
      </div>
    </details>
  );
}

function Field({ label, as = "input", hint, error, ...props }) {
  const Component = as;
  const shared =
    `mt-1 w-full rounded-xl border bg-white/[0.07] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${error ? "border-rose-400/80 focus:border-rose-300 focus:ring-rose-400/30" : "border-white/10 focus:border-sky-400/60 focus:ring-sky-400/30"}`;
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <Component className={shared} aria-invalid={Boolean(error)} aria-describedby={error ? `${props.id}-error` : undefined} {...props} />
      {error ? <p id={`${props.id}-error`} className="mt-1 text-xs text-rose-200">{error}</p> : null}
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </label>
  );
}

function SelectField({ label, hint, options, placeholder, error, ...props }) {
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <select
        {...props}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${props.id}-error` : undefined}
        className={`mt-1 w-full rounded-xl border bg-white/[0.07] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 ${error ? "border-rose-400/80 focus:border-rose-300 focus:ring-rose-400/30" : "border-white/10 focus:border-sky-400/60 focus:ring-sky-400/30"}`}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? <p id={`${props.id}-error`} className="mt-1 text-xs text-rose-200">{error}</p> : null}
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </label>
  );
}
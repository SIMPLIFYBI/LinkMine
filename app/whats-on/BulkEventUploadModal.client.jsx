"use client";

import { useMemo, useRef, useState } from "react";

const CSV_HEADERS = [
  "id",
  "title",
  "summary",
  "description",
  "starts_at",
  "ends_at",
  "timezone",
  "delivery_method",
  "location_name",
  "address_line1",
  "address_line2",
  "suburb",
  "state",
  "postcode",
  "country",
  "place_id",
  "join_url",
  "external_url",
  "organizer_name",
  "organizer_url",
  "tags",
  "status",
  "cancel_reason",
  "metadata_json",
];

function buildTemplateCsv() {
  const sample = [
    "",
    "Mine Planning Roundtable",
    "Peer roundtable on short-interval planning",
    "A practical operator-led session focused on production planning workflows.",
    "2027-02-20T08:30:00+10:00",
    "2027-02-20T10:00:00+10:00",
    "Australia/Brisbane",
    "in_person",
    "Innovation Hub",
    "12 Example Street",
    "Level 2",
    "Brisbane",
    "QLD",
    "4000",
    "AU",
    "",
    "",
    "https://example.com/events/mine-planning-roundtable",
    "YouMine",
    "https://youmine.io",
    "networking|planning|operations",
    "published",
    "",
    "{\"source\":\"admin_csv\",\"batch\":\"jan_2027\"}",
  ];

  const quote = (value) => {
    const raw = String(value ?? "");
    if (raw.includes(",") || raw.includes("\n") || raw.includes('"')) {
      return `"${raw.replaceAll('"', '""')}"`;
    }
    return raw;
  };

  return `${CSV_HEADERS.join(",")}\n${sample.map(quote).join(",")}\n`;
}

export default function BulkEventUploadModal({ open, onClose, onImported }) {
  const overlayRef = useRef(null);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [problems, setProblems] = useState([]);
  const [result, setResult] = useState(null);

  const templateCsv = useMemo(() => buildTemplateCsv(), []);

  if (!open) return null;

  function downloadTemplate() {
    const blob = new Blob([templateCsv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "events-bulk-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function submit() {
    if (!file || saving) return;

    setSaving(true);
    setError("");
    setProblems([]);
    setResult(null);

    try {
      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/events/bulk-upload", {
        method: "POST",
        body: form,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProblems(Array.isArray(data?.problems) ? data.problems : []);
        throw new Error(data?.error || `Upload failed (HTTP ${res.status})`);
      }

      setResult(data);
      onImported?.(data);
    } catch (e) {
      setError(e?.message || "Upload failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto" aria-hidden={false}>
      <div
        ref={overlayRef}
        onClick={(event) => {
          if (event.target === overlayRef.current) onClose?.();
        }}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <aside
        role="dialog"
        aria-modal="true"
        className="absolute inset-y-0 right-0 w-full max-w-2xl overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl ring-1 ring-white/10"
      >
        <div className="flex items-start gap-3 border-b border-white/10 bg-slate-900/80 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-base font-semibold text-white">Bulk Upload Events (CSV)</div>
            <div className="mt-1 text-xs text-slate-400">Admin only. Existing rows can be updated by including `id`.</div>
          </div>
          <button onClick={onClose} className="rounded-md border border-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/10">
            Close
          </button>
        </div>

        <div className="h-[calc(100%-52px)] overflow-y-auto px-4 py-4 text-slate-200">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <div className="text-sm font-semibold text-white">Required columns</div>
            <p className="mt-1 text-xs text-slate-400">Use the template to ensure all columns are present and in the right order.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadTemplate}
                className="rounded-md border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/20"
              >
                Download CSV template
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-white/10 bg-slate-950/40 p-3">
            <label className="mb-1 block text-xs font-semibold text-slate-300">CSV file</label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              className="w-full rounded-md border border-white/10 bg-slate-950/40 px-3 py-2 text-sm text-white"
            />
            <p className="mt-2 text-xs text-slate-500">Tags can be separated with `|` or `;` (example: `networking|operations`).</p>
          </div>

          {error ? (
            <div className="mt-4 rounded border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
              {error}
            </div>
          ) : null}

          {problems.length ? (
            <div className="mt-4 rounded border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">
              <div className="font-semibold">Validation errors</div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {problems.slice(0, 20).map((problem, index) => (
                  <li key={`${problem}-${index}`}>{problem}</li>
                ))}
              </ul>
              {problems.length > 20 ? <div className="mt-2 text-xs">+{problems.length - 20} more</div> : null}
            </div>
          ) : null}

          {result?.ok ? (
            <div className="mt-4 rounded border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">
              Imported {result.imported} events ({result.inserted} inserted, {result.upserted} upserted).
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
              disabled={!file || saving}
            >
              {saving ? "Uploading…" : "Upload CSV"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

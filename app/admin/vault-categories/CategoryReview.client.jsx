"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { updateReviewedCategory } from "@/lib/vaultCategoryAssignments.mjs";

const key = "youmine:vault-category-revisions:20270101";

export default function CategoryReview({ rows }) {
  const [entries, setEntries] = useState(rows);
  const [revisions, setRevisions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      setRevisions(JSON.parse(localStorage.getItem(key) || "{}"));
    } catch {
      setMessage("Allow local storage to keep a record for undo.");
    }
  }, []);
  const pending = entries.filter(row => row.eligible);
  const applied = entries.filter(row => row.category_id === row.category.id && revisions?.[row.id] === row.updated_at);

  async function save(undo) {
    setBusy(true);
    const batch = undo ? applied : pending;
    const record = { ...revisions };
    let changed = 0;
    try {
      const sb = supabaseBrowser();
      localStorage.setItem(key, JSON.stringify(record));
      for (const row of batch) {
        const result = await updateReviewedCategory(sb, row, undo);
        if (!result) continue;
        if (undo) delete record[row.id];
        else record[row.id] = result.updated_at;
        changed++;
        setRevisions({ ...record });
        setEntries(previous => previous.map(item =>
          item.id === row.id ? { ...item, ...result, eligible: false } : item
        ));
        localStorage.setItem(key, JSON.stringify(record));
      }
      setMessage(`${changed} updated, ${batch.length - changed} skipped. Refresh to check the saved values.`);
    } catch {
      setMessage(`Stopped after ${changed} updates. Refresh to check your access and the current values.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-semibold">Review Vault categories</h1>
      <p className="my-4">These changes affect the live Vault. Only approved listings that still have no category and match the reviewed version can be updated. Undo is available in this browser until a listing changes again.</p>
      <ul className="divide-y divide-white/15">
        {entries.map(row => (
          <li key={row.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
            <span>{row.title}</span>
            <strong className="text-sky-300">{row.eligible ? row.category.name : applied.includes(row) ? "Saved · " + row.category.name : "Skipped"}</strong>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" disabled={busy || !revisions || !pending.length} onClick={() => save(false)}
          className="rounded-full bg-sky-300 px-5 py-3 font-semibold text-slate-950 disabled:opacity-40">Apply {pending.length} assignments</button>
        <button type="button" disabled={busy || !applied.length} onClick={() => save(true)}
          className="rounded-full border px-5 py-3 disabled:opacity-40">Undo {applied.length} assignments</button>
      </div>
      <p className="mt-3" role="status">{busy ? "Saving…" : message}</p>
    </section>
  );
}

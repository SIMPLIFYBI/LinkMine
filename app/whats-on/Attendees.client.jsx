"use client";

import { useState } from "react";
import { Download, Search } from "lucide-react";
import { attendeeCsv, dateOf } from "@/lib/whatsOn.mjs";
import { download, Status } from "./CalendarUI";
import s from "./whatsOn.module.css";

export default function Attendees({ rows, item, change, busy, full, past }) {
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [cancel, setCancel] = useState(null);
  const results = rows.filter(row =>
    (!filter || filter === row.status) &&
    [row.booking_name, row.booking_email, row.booking_phone].join(" ").toLowerCase().includes(search.toLowerCase().trim())
  );
  return (
    <section className={s.roster}>
      <div className={s.split}>
        <h3>Attendees</h3>
        <button className={s.secondary} disabled={!results.length} onClick={() =>
          download(attendeeCsv(results), "text/csv;charset=utf-8", item.id + "-attendees.csv")}>
          <Download size={16} />Export CSV ({results.length})
        </button>
      </div>
      <div className={s.choices} aria-label="Booking status" role="group">
        {[["", "All"], ["pending", "Requests"], ["confirmed", "Confirmed"], ["waitlisted", "Waitlist"], ["cancelled", "Cancelled"]].map(([value, label]) => (
          <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}>
            {label} {value ? rows.filter(row => row.status === value).length : rows.length}
          </button>
        ))}
      </div>
      <div className={s.search}>
        <Search size={16} /><input type="search" placeholder="Search attendees" aria-label="Search attendees"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      {full && !past && <p className={s.muted}>All places are taken. You can still waitlist new requests.</p>}
      {!results.length && <p className={s.muted}>{rows.length ? "No matching attendees." : "New booking requests will appear here."}</p>}
      {results.map(row => (
        <article key={row.id}>
          <div className={s.split}><strong>{row.booking_name}</strong><Status value={row.status} /></div>
          <a href={"mailto:" + encodeURIComponent(row.booking_email)}>{row.booking_email}</a>
          {row.booking_phone && <p>{row.booking_phone}</p>}
          {row.notes && <p>{row.notes}</p>}
          <small>Requested {dateOf(row.booked_at)}</small>
          {row.status !== "cancelled" && !past && (cancel === row.id ? (
            <div className={s.actions}>
              <button className={s.danger} disabled={busy} onClick={() => { setCancel(null); change(row, "cancelled"); }}>Confirm cancellation</button>
              <button className={s.secondary} onClick={() => setCancel(null)}>Keep booking</button>
            </div>
          ) : (
            <div className={s.actions}>
              {row.status !== "confirmed" && <button disabled={busy || full} className={s.primary} onClick={() => change(row, "confirmed")}>Confirm</button>}
              {row.status !== "waitlisted" && <button disabled={busy} className={s.secondary} onClick={() => change(row, "waitlisted")}>Waitlist</button>}
              <button className={s.textButton} disabled={busy} onClick={() => setCancel(row.id)}>Cancel</button>
            </div>
          ))}
        </article>
      ))}
    </section>
  );
}

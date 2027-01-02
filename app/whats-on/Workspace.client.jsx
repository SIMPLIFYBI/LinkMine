"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, ChevronRight, FileUp, GraduationCap, Plus, Search } from "lucide-react";
import { compareDates, dateOf, filterListings } from "@/lib/whatsOn.mjs";
import { ErrorNotice, ListingRow, Status } from "./CalendarUI";
import s from "./whatsOn.module.css";

function Choices({ values, active, set, label }) {
  return (
    <div className={s.choices} role="group" aria-label={label}>
      {values.map(([key, text]) => <button key={key} onClick={() => set(key)} aria-pressed={active === key}>{text}</button>)}
    </div>
  );
}

function MyBookings({ data, openItem, calendar }) {
  const [filter, setFilter] = useState("upcoming");
  const now = Date.now();
  const results = data.bookings.filter(({ status, item }) => {
    if (status === "cancelled") return filter === "cancelled";
    const upcoming = item && new Date(item.ends_at) > now;
    return upcoming ? filter === "upcoming" : filter === "past";
  }).sort((a, b) => (Date.parse(a.item?.starts_at || a.booked_at) - Date.parse(b.item?.starts_at || b.booked_at)) * (filter === "upcoming" ? 1 : -1));
  return (
    <>
      <h2>My bookings</h2>
      <p>Bookings made on YouMine appear here. For external bookings, contact the organiser directly.</p>
      <Choices values={[["upcoming", "Upcoming"], ["past", "Past"], ["cancelled", "Cancelled"]]} label="Booking history" active={filter} set={setFilter} />
      {results.length ? <div className={s.rows}>
        {results.map(({ id, item, status, booked_at, cancelled_title }) => item && !cancelled_title
          ? <ListingRow key={id} item={item} status={status} onOpen={openItem} />
          : <div key={id} className={s.simpleRow}><span><strong>{cancelled_title || "Listing unavailable"}</strong>
            <small>Requested {dateOf(booked_at)}</small></span><Status value={status} /></div>)}
      </div> : <div className={s.blank}>
        <CalendarDays size={28} /><h3>No {filter} bookings</h3>
        <button className={s.secondary} onClick={calendar}>Browse the calendar<ArrowRight size={16} /></button>
      </div>}
    </>
  );
}

function Organiser({ data, course, create, openItem, upload }) {
  const [filter, setFilter] = useState("upcoming");
  const [search, setSearch] = useState("");
  const pending = item => Date.parse(item.starts_at) <= Date.now() ? 0 : item.requests?.filter(b => b.status === "pending").length || 0;
  const total = data.listings.reduce((sum, item) => sum + pending(item), 0);
  const now = Date.now();
  const matches = title => title.toLowerCase().includes(search.trim().toLowerCase());
  const results = filterListings(data.listings, { search }).filter(item => {
    if (item.status === "cancelled") return filter === "cancelled";
    if (filter === "requests") return pending(item);
    return filter === "past" ? Date.parse(item.ends_at) <= now : Date.parse(item.ends_at) > now;
  }).sort((a,b) => compareDates(a,b) * (filter === "past" ? -1 : 1));
  const courses = data.courses.filter(c => matches(c.title));
  const submissions = data.submissions.filter(entry => matches(entry.title));
  const provider = c => data.providers.find(p => p.id === c.consultant_id);
  return (
    <>
      <div className={s.split}>
        <h2>Organiser</h2>
        {data.isAdmin && <button className={s.secondary} onClick={upload}><FileUp size={16} />Import CSV</button>}
      </div>
      <p>Choose an event or session to manage places, review requests or download an attendee list.</p>
      {total > 0 && <button className={s.inbox} onClick={() => { setFilter("requests"); setSearch(""); }}>
        {total} booking {total === 1 ? "request needs" : "requests need"} review <ArrowRight size={17} />
      </button>}
      <div className={s.split}>
        <Choices label="Organiser listings" active={filter} set={setFilter} values={[
          ["upcoming", "Upcoming"], ["requests", "Requests"], ["courses", "Courses"],
          ["submissions", "Submissions"], ["past", "Past"], ["cancelled", "Cancelled"],
        ]} />
        <div className={s.search}><Search size={17} /><input aria-label="Search my listings" placeholder="Search listings" type="search" value={search}
          onChange={e => setSearch(e.target.value)} /></div>
      </div>
      {filter === "submissions" ? (
        <>
          <p>Open an approved event under Upcoming to enable bookings.</p>
          {submissions.length ? submissions.map(entry => (
            <div className={s.simpleRow} key={entry.id}>
              <div><strong>{entry.title}</strong><p>Submitted {dateOf(entry.submitted_at)}</p></div>
              <Status value={entry.status === "pending" ? "In review" : entry.status} />
            </div>
          )) : <div className={s.blank}>No matching submissions.</div>}
        </>
      ) : filter === "courses" ? courses.length ? courses.map(c => (
        <button className={s.simpleRow} key={c.id} onClick={() => course(provider(c), c.id)}>
          <GraduationCap size={22} /><span><strong>{c.title}</strong><small>{provider(c)?.name} · {c.count} sessions</small></span>
          <Status value={c.status} /><ChevronRight size={17} />
        </button>
      )) : <div className={s.blank}>No courses here yet.</div> : (
        results.length ? <div className={s.rows}>{results.map(item => (
          <ListingRow key={item.id} item={item} onOpen={openItem} meta={<>
            {item.course_status && item.course_status !== "published" && <Status value={item.course_status} />}
            {item.status !== "published" && item.status !== "scheduled" && <Status value={item.status} />}
            {pending(item) > 0 && <span className={s.pending}>{pending(item)} requested</span>}
            <span>{item.requests?.filter(b => b.status === "confirmed").length || 0} confirmed</span>
          </>} />
        ))}</div> : <div className={s.blank}>
          <h3>{search ? "No matching listings" : filter === "requests" ? "No requests to review" : "No " + filter + " listings"}</h3>
          {filter === "upcoming" && !search && <button className={s.secondary} onClick={() => create()}><Plus size={16} />Create a listing</button>}
        </div>
      )}
      {!data.eventBookingsReady && <p className={s.muted}>Event registration currently uses external links. Training booking tools are available.</p>}
    </>
  );
}

export default function Workspace({ view, workspace, ...actions }) {
  return (
    <section className={s.workspace} aria-busy={workspace.loading}>
      {workspace.error ? <ErrorNotice message={workspace.error} retry={workspace.retry} /> :
        !workspace.data ? <p role="status">Loading your {view === "bookings" ? "bookings" : "listings"}…</p> :
        view === "bookings" ? <MyBookings data={workspace.data} {...actions} /> : <Organiser data={workspace.data} {...actions} />}
    </section>
  );
}

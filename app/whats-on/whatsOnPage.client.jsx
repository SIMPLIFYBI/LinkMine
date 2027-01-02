"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, ClipboardList, Plus, TicketCheck } from "lucide-react";
import { useAuth } from "@/app/components/AuthProvider";
import { calendarRange, dayKey, fromKey, monthStart } from "@/lib/whatsOn.mjs";
import Calendar, { defaultFilters } from "./Calendar.client";
import { Dialog, ErrorNotice, useData } from "./CalendarUI";
import s from "./whatsOn.module.css";

function Opening() { return <div className={s.opening} role="status">Opening…</div>; }
const ListingDrawer = dynamic(() => import("./whatsOnDrawer.client"), { loading: Opening });
const Workspace = dynamic(() => import("./Workspace.client"), { loading: Opening });
const Create = dynamic(() => import("./SubmitEventModal.client"), { loading: Opening });
const ListingForm = dynamic(() => import("./EventEditorModal.client"), { loading: Opening });
const CourseEditor = dynamic(() => import("../training/schedule/CourseEditorModal.client"), { loading: Opening });
const BulkUpload = dynamic(() => import("./BulkEventUploadModal.client"), { loading: Opening });

const tabs = [
  ["calendar", "Calendar", CalendarDays],
  ["bookings", "My bookings", TicketCheck],
  ["organiser", "Organiser", ClipboardList],
];

function SignedOut({ view }) {
  const attending = view === "bookings";
  const redirect = encodeURIComponent("/whats-on?view=" + view);
  const Icon = attending ? TicketCheck : ClipboardList;
  return (
    <div className={s.welcome}>
      <Icon size={34} />
      <h2>{attending ? "Your bookings in one place" : "Host on YouMine for free"}</h2>
      <p>{attending ? "Sign in to track requests, see confirmed places and cancel a booking." :
        "List an event, schedule training and manage attendees. You’ll need an approved consultant or creator profile to submit an event."}</p>
      <div className={s.actions}>
        <Link href={"/login?redirect=" + redirect} className={s.primary}>Log in <ArrowRight size={16} /></Link>
        <Link href={"/signup?redirect=" + redirect} className={s.secondary}>Join free</Link>
      </div>
    </div>
  );
}

export default function WhatsOnPage({ initialDay }) {
  const auth = useAuth();
  return <CalendarPage key={auth.user?.id || "guest"} auth={auth} initialDay={initialDay} />;
}

function CalendarPage({ initialDay, auth }) {
  const params = useSearchParams();
  const view = tabs.find(([key]) => key === params.get("view"))?.[0] || "calendar";
  const requested = params.get("item");
  const start = params.get("start");
  const [month, setMonth] = useState(() => monthStart(fromKey(initialDay)));
  const [today, setToday] = useState(initialDay);
  const [zone, setZone] = useState("");
  const [overlay, setOverlay] = useState(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [calendar, setCalendar] = useState({ mode: "month", filters: defaultFilters, selected: "" });
  const range = useMemo(() => calendarRange(month), [month]);
  const path = "/api/calendar?" + new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString() });
  const feed = useData(view === "calendar" && zone ? path : null, version);
  const needManager = view === "organiser" || overlay?.kind === "create";
  const workspace = useData(auth.user && needManager ? "/api/calendar/workspace?view=organiser" : null, version);
  const bookings = useData(auth.user && view === "bookings" ? "/api/calendar/workspace?view=bookings" : null, version);

  useEffect(() => {
    const now = new Date();
    setToday(dayKey(now));
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone?.replaceAll("_", " ") || "Local time");
    if (!zone || requested) {
      const target = requested && start && Number.isFinite(Date.parse(start)) ? new Date(start) : now;
      setMonth(monthStart(target));
    }
  }, [requested, start, zone]);

  useEffect(() => {
    if (auth.loading || !requested || !feed.data || !zone || view !== "calendar") return;
    if (start && Number.isFinite(Date.parse(start)) && dayKey(monthStart(new Date(start))) !== dayKey(month)) return;
    const match = feed.data.items.find(item => item.id === requested);
    if (match) setOverlay({ kind: "detail", item: match });
    else setNotice("This listing is no longer on the calendar for that date.");
    const url = new URL(window.location.href);
    url.searchParams.delete("item");
    url.searchParams.delete("start");
    window.history.replaceState(null, "", url);
  }, [auth.loading, feed.data, requested, start, month, zone, view]);

  function navigate(next) {
    setNotice("");
    setOverlay(null);
    if (view !== next) window.history.pushState(null, "", next === "calendar" ? "/whats-on" : "/whats-on?view=" + next);
  }

  function refresh(message) {
    setVersion(n => n + 1);
    if (message) setNotice(message);
  }
  function close() { setOverlay(null); }
  function create(date) { setOverlay({ kind: "create", date }); }
  function openItem(item) { setOverlay({ kind: "detail", item }); }
  function course(provider, courseId, sessionId) {
    setOverlay({ kind: "course", provider, courseId, sessionId });
  }
  function saved(message) {
    navigate("organiser");
    refresh(message);
  }

  const kind = overlay?.kind;
  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <header className={s.heading}>
          <h1>What’s On<span>.</span></h1>
          <p>Explore industry events and training. List yours and manage bookings for free.</p>
          <button className={s.primary} onClick={() => create()}><Plus size={19} /><span>Create<span> a listing</span></span></button>
        </header>
        <nav className={s.tabs} aria-label="What's On">
          {tabs.map(([key, label, Icon]) => (
            <button key={key} type="button" onClick={() => navigate(key)} aria-current={view === key ? "page" : undefined}>
              <Icon size={17} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        {notice && <div className={s.notice} role="status">{notice}<button className={s.textButton} onClick={() => setNotice("")}>Dismiss</button></div>}
        {view === "calendar" ? (
          <Calendar {...{ range, month, setMonth, today, zone, feed, openItem, create }} state={calendar}
            update={patch => setCalendar(old => ({ ...old, ...patch }))} />
        ) : auth.loading ? <Opening /> : !auth.user ? <SignedOut view={view} /> : (
          <Workspace view={view} workspace={view === "bookings" ? bookings : workspace} openItem={openItem} course={course}
            create={create} upload={() => setOverlay({ kind: "bulk" })} calendar={() => navigate("calendar")} />
        )}

        {kind === "create" && (
          <Dialog title="Create a listing" onClose={close}>
            {auth.loading || workspace.loading ? <Opening /> : !auth.user ? <SignedOut view="organiser" /> :
              workspace.error ? <ErrorNotice message={workspace.error} retry={workspace.retry} /> :
              <Create profile={workspace.data} choose={(type, provider) => setOverlay({ kind: "form", type, provider, date: overlay.date })}
                upload={() => setOverlay({ kind: "bulk" })} />}
          </Dialog>
        )}
        {kind === "detail" && <ListingDrawer key={overlay.item.id} item={overlay.item} openItem={openItem} user={auth.user} onClose={close}
          refresh={refresh} manageCourse={course} edit={item => setOverlay({ kind: "form", type: "event", item })} />}
        {kind === "form" && <ListingForm {...overlay} onClose={close} saved={saved} />}
        {kind === "course" && <CourseEditor open canManage courseId={overlay.courseId} initialSessionId={overlay.sessionId}
          seedMeta={{ consultantId: overlay.provider.id, providerName: overlay.provider.name }}
          onChanged={() => refresh()} onClose={close} />}
        {kind === "bulk" && <BulkUpload open onClose={close} onImported={() => saved("Import complete. Your listings are up to date.")} />}
      </div>
    </div>
  );
}

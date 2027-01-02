"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Clock3, MapPin, Pencil, Tickets, UsersRound } from "lucide-react";
import { consultantPublicPath } from "@/lib/consultantUrls";
import { deliveryLabels, kindLabel, listingPath, locationOf, webUrl } from "@/lib/whatsOn.mjs";
import { api, Dialog, ErrorNotice, ExternalLinkButton, Schedule, ShareTools, Status, useData } from "./CalendarUI";
import Attendees from "./Attendees.client";
import s from "./whatsOn.module.css";

function price(item) {
  if (item.price_cents == null) return "";
  if (!item.price_cents) return "Free";
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency: item.currency || "AUD", currencyDisplay: "code" })
      .format(item.price_cents / 100) + (item.gst_included ? " incl. GST" : "");
  } catch { return item.price_cents / 100 + " " + item.currency; }
}

function Request({ user, item, busy, submit, full }) {
  const [show, setShow] = useState(false);
  if (!user) {
    const redirect = encodeURIComponent(listingPath(item));
    return <div className={s.actions}>
      <Link className={s.primary} href={"/login?redirect=" + redirect}>Log in to request a place<ArrowRight size={16} /></Link>
      <Link className={s.secondary} href={"/signup?redirect=" + redirect}>Join free</Link>
    </div>;
  }
  if (!show) return <button className={s.primary} disabled={busy} onClick={() => setShow(true)}>
    {full ? "Request a waitlist place" : "Request a place"}<ArrowRight size={16} />
  </button>;
  return (
    <form className={s.form} onSubmit={e => {
      e.preventDefault();
      submit(Object.fromEntries(new FormData(e.currentTarget)));
    }}>
      <p>The organiser will receive your name and {user.email} to review this request. Your place is only reserved once confirmed.</p>
      {!!item.price_cents && <p>Arrange payment directly with the training provider.</p>}
      <label className={s.field}>Attendee name<input name="bookingName" autoComplete="name" maxLength={120} required
        defaultValue={user.user_metadata?.full_name || user.user_metadata?.name || ""} /></label>
      <label className={s.field}>Phone (optional)<input type="tel" name="bookingPhone" autoComplete="tel" maxLength={50} /></label>
      <label className={s.field}>Note to organiser (optional)<textarea name="notes" rows={2} maxLength={1000} /></label>
      <button className={s.primary} disabled={busy}>{busy ? "Sending…" : "Send booking request"}</button>
    </form>
  );
}

function RegistrationSettings({ session, confirmed, busy, update }) {
  return (
    <details className={s.settings}>
      <summary>
        Booking settings · {session.bookings_enabled ? "Open" : "Off"}
        {session.capacity != null && " · " + confirmed + " of " + session.capacity + " filled"}
      </summary>
      <form className={s.form} onSubmit={e => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const capacity = fields.get("capacity");
        update({ action: "settings", enabled: fields.has("enabled"), capacity: capacity ? Number(capacity) : null });
      }}>
        <label className={s.check}><input type="checkbox" name="enabled" defaultChecked={session.bookings_enabled} />Accept requests on YouMine</label>
        <label className={s.field}>Places (optional)<input name="capacity" type="number" min={Math.max(1, confirmed)} max="100000" placeholder="Unlimited" defaultValue={session.capacity ?? ""} /></label>
        <p className={s.muted}>Review each request before confirming a place. Turning this off keeps existing bookings.</p>
        <button className={s.secondary} disabled={busy}>Save booking settings</button>
      </form>
    </details>
  );
}

function OtherSessions({ item, openItem, busy }) {
  const [expanded, setExpanded] = useState(false);
  const { data, error, loading, retry } = useData(expanded ? "/api/training/courses/" + item.course_id : null);
  const sessions = data?.sessions?.filter(session =>
    session.id !== item.session_id && session.status === "scheduled" && Date.parse(session.starts_at) > Date.now()
  ) || [];
  return (
    <details className={s.settings} onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Other dates for this course</summary>
      <ErrorNotice message={error} retry={retry} />
      {loading && <p role="status">Finding other sessions…</p>}
      {data && !sessions.length && <p>No other dates are scheduled.</p>}
      {sessions.map(session => {
        const alternative = {
          ...session, id: "training-" + session.id, session_id: session.id, type: "training",
          course_id: data.id, course_status: data.status, title: data.title, summary: data.summary,
          description: data.description, tags: data.tags, level: data.level, duration_hours: data.duration_hours,
          consultant_id: item.consultant_id, provider_name: item.provider_name, provider_slug: item.provider_slug,
        };
        return (
          <button className={s.simpleRow} key={session.id} disabled={busy} onClick={() => openItem(alternative)}>
            <span><strong><Schedule item={alternative} /></strong><small>{[locationOf(session), price(session)].filter(Boolean).join(" · ")}</small></span>
            <ArrowRight size={17} />
          </button>
        );
      })}
    </details>
  );
}

export default function ListingDrawer({ item, user, onClose, manageCourse, edit, refresh, openItem }) {
  const training = item.type === "training";
  const endpoint = training ? "/api/training/sessions/" + item.session_id + "/bookings" : "/api/events/" + item.event_id + "/bookings";
  const { data, error, retry, loading } = useData(endpoint);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failure, setFailure] = useState("");
  const [confirm, setConfirm] = useState("");
  const [manage, setManage] = useState(!!item.requests);
  const progress = useRef(null);
  const own = data?.currentBooking;
  const enabled = data?.session?.bookings_enabled;
  const existing = own && own.status !== "cancelled";
  const confirmed = data?.bookings?.filter(row => row.status === "confirmed").length || 0;
  const full = data?.availability?.hasAvailability === false ||
    (data?.canManage && data.session.capacity != null && confirmed >= data.session.capacity);
  const places = data?.availability?.remainingPlaces;
  const past = Date.parse(data?.session?.starts_at || item.starts_at) <= Date.now();
  const published = training ? data?.session?.status === "scheduled" && data.session.course?.status === "published" : data?.session?.status === "published";
  const provider = item.provider_name || item.organizer_name;
  const external = webUrl(training ? item.booking_url : item.external_url);
  const showRoster = manage && data?.canManage;
  const disabled = busy || loading;
  const cancelled = data?.session?.status === "cancelled" || item.status === "cancelled";
  const canCancelListing = !past && !cancelled && (training ? item.canCancelListing : data?.supported && published);
  const noun = training ? "session" : "event";

  async function send(path, method, body, message) {
    if (disabled) return;
    setBusy(true);
    setFailure("");
    setFeedback("");
    try {
      await api(path, { method, body });
      if (method === "DELETE") { refresh(); onClose(); return; }
      if (path === "/api/calendar/cancel") { refresh(message); onClose(); return; }
      setFeedback(message);
      setConfirm("");
      retry();
      refresh();
    } catch (err) {
      setFailure(err.message);
      retry();
    }
    finally {
      setBusy(false);
      requestAnimationFrame(() => progress.current?.scrollIntoView({ block: "nearest" }));
    }
  }

  const change = (booking, status) => send(training ? "/api/training/bookings/" + booking.id : endpoint,
    "PATCH", { id: booking.id, previous: booking.status, status }, status === "cancelled" ? "Booking cancelled." : "Booking updated.");
  return (
    <Dialog title={kindLabel(item) + (showRoster ? " · Manage" : " details")} onClose={onClose} wide={showRoster} busy={busy}>
      <div className={s.detail} data-kind={item.type}>
        <div className={s.kicker}><i className={s.dot} />{deliveryLabels[item.delivery_method]}{price(item) && " · " + price(item)}</div>
        <h3>{item.title}</h3>
        {provider && (training && item.consultant_id ?
          <Link href={consultantPublicPath({ id: item.consultant_id, slug: item.provider_slug })} className={s.textButton}>{provider}<ArrowRight size={16} /></Link> :
          <p>{provider}</p>)}
        <div className={s.fact}><Clock3 size={18} /><div><Schedule item={item} />
          <small>Your time · {Intl.DateTimeFormat().resolvedOptions().timeZone}</small></div></div>
        <div className={s.fact}><MapPin size={18} /><div>{locationOf(item)}
          {item.delivery_method !== "online" && <small>{[item.address_line1, item.address_line2, item.postcode].filter(Boolean).join(", ")}</small>}</div></div>
        {cancelled && <div><Status value="cancelled" /></div>}
        {data?.canManage && !cancelled && <div className={s.actions}>
          <button className={s.secondary} onClick={() => setManage(!manage)}><UsersRound size={17} />{manage ? "View listing" : "Manage bookings"}</button>
          <button className={s.secondary} onClick={() => training ? manageCourse({ id: item.consultant_id, name: provider }, item.course_id, item.session_id) : edit(item)}>
            <Pencil size={16} />{training ? "Edit session" : "Edit event"}
          </button>
        </div>}
      </div>
      <div ref={progress} aria-live="polite">
        {feedback && <p className={s.notice}>{feedback}</p>}
        <ErrorNotice message={failure || error} retry={error ? retry : undefined} />
        {loading && <p role="status" className={s.muted}>Checking bookings…</p>}
      </div>
      {showRoster ? (
        <>
          {!cancelled && !past && (training || data.supported ? (
            <RegistrationSettings key={String(enabled) + data.session.capacity} session={data.session} busy={disabled} confirmed={confirmed}
              update={body => send(training ? "/api/training/sessions/" + item.session_id : endpoint, "PATCH",
                training ? { bookings_enabled: body.enabled, capacity: body.capacity } : body, "Booking settings updated.")} />
          ) : <p className={s.muted}>YouMine event bookings are not enabled yet. Use Edit event to add an external registration link.</p>)}
          {(training || data.supported) && <Attendees rows={data.bookings || []} {...{ item, full, change }} past={past || cancelled} busy={disabled} />}
          {canCancelListing && (confirm === "listing" ? (
            <div className={s.booking}>
              <strong>Cancel this {noun} for everyone?</strong>
              <p>This removes the date from the calendar and cancels all active YouMine bookings. You can still export the roster. This cannot be undone.</p>
              <p>Contact people who booked externally and arrange any refunds directly.</p>
              <div className={s.actions}>
                <button className={s.danger} disabled={disabled} onClick={() => send("/api/calendar/cancel", "POST",
                  { type: item.type, id: training ? item.session_id : item.event_id }, "Date cancelled. The roster is in Organiser under Cancelled.")}>
                  Yes, cancel {noun}
                </button>
                <button className={s.secondary} disabled={disabled} onClick={() => setConfirm("")}>Keep {noun}</button>
              </div>
            </div>
          ) : <button className={s.textButton} onClick={() => setConfirm("listing")}>Cancel {noun}</button>)}
          {!training && !data.bookings?.length && (confirm === "delete" ?
            <div className={s.actions}><button className={s.danger} disabled={disabled} onClick={() => send("/api/events/" + item.event_id, "DELETE")}>Permanently delete event</button>
              <button className={s.secondary} onClick={() => setConfirm("")}>Keep event</button></div> :
            <button className={s.textButton} onClick={() => setConfirm("delete")}>Delete event</button>)}
        </>
      ) : (
        <>
          {existing ? <div className={s.booking}>
            <div className={s.split}><strong>Your booking</strong><Status value={own.status} /></div>
            {own.status === "pending" && <p>The organiser is reviewing your request.</p>}
            {own.status === "waitlisted" && <p>You’re on the waitlist. Check My bookings for updates.</p>}
            {!past && (confirm === "cancel" ? <div className={s.actions}>
              <button disabled={disabled} className={s.danger} onClick={() => change(own, "cancelled")}>Confirm cancellation</button>
              <button className={s.secondary} onClick={() => setConfirm("")}>Keep booking</button>
            </div> : <button className={s.textButton} disabled={disabled} onClick={() => setConfirm("cancel")}>Cancel booking</button>)}
          </div> : data && !data.canManage && enabled && published && !past && (
            <div className={s.booking}>
              <div className={s.fact}><Tickets size={18} />{full ? "Full · Waitlist requests welcome" :
                places != null && data.availability.displayMode !== "availability_only" ? places + (places === 1 ? " place left" : " places left") :
                "Bookings open"}</div>
              <Request {...{ item, user, full }} busy={disabled} submit={body => send(endpoint, "POST", body, "Request sent. Track it in My bookings.")} />
            </div>
          )}
          {past && <p className={s.muted}>This {training ? "session" : "event"} has {Date.parse(item.ends_at) < Date.now() ? "ended" : "started"}.</p>}
          {external && <ExternalLinkButton href={external} primary={!enabled && !past}>
            {enabled || past ? "Visit listing" : training ? "Book with provider" : "Visit event website"}
          </ExternalLinkButton>}
          {!!data && (!enabled || data.canManage || own?.status === "confirmed") &&
            <ExternalLinkButton href={item.join_url}>Open joining link</ExternalLinkButton>}
          {training && item.course_id && <OtherSessions item={item} openItem={openItem} busy={busy} />}
          {item.summary && <p>{item.summary}</p>}
          {item.description && item.description !== item.summary && <p className={s.description}>{item.description}</p>}
          {item.organizer_url !== external && <ExternalLinkButton href={item.organizer_url}>Organiser website</ExternalLinkButton>}
          {(item.level || item.duration_hours || item.tags?.length > 0) && <div className={s.tags}>
            {[...new Set([item.level, item.duration_hours && item.duration_hours + " hours", ...(item.tags || [])].filter(Boolean))].map(tag => <span key={tag}>{tag}</span>)}
          </div>}
          <ShareTools item={item} />
        </>
      )}
    </Dialog>
  );
}

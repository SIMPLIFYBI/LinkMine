"use client";

import { useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { dayKey, deliveryLabels, shiftDay } from "@/lib/whatsOn.mjs";
import { api, Dialog, ErrorNotice } from "./CalendarUI";
import s from "./whatsOn.module.css";

function Field({ label, ...props }) {
  return <label className={s.field}>{label}<input {...props} /></label>;
}

const pattern = "yyyy-MM-dd'T'HH:mm";
function localTime(value, zone) {
  const time = fromZonedTime(value, zone);
  if (!Number.isFinite(time.getTime()) || formatInTimeZone(time, zone, pattern) !== value) {
    throw new Error("Check the time zone and local times, including any daylight saving change.");
  }
  return time;
}

export default function ListingForm({ type, item, date, provider, onClose, saved }) {
  const training = type === "training";
  const [delivery, setDelivery] = useState(item?.delivery_method || "in_person");
  const [method, setMethod] = useState("native");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const zones = Intl.supportedValuesOf?.("timeZone") || [];
  const initialZone = item?.timezone || browserZone;
  const day = dayKey(date || shiftDay(new Date(), 1));
  const [initialTimes] = useState(() => {
    if (!item) return { start: day + "T09:00", end: day + "T10:00", zone: browserZone };
    try {
      return { start: formatInTimeZone(item.starts_at, initialZone, pattern), end: formatInTimeZone(item.ends_at, initialZone, pattern), zone: initialZone };
    } catch {
      return { start: formatInTimeZone(item.starts_at, browserZone, pattern), end: formatInTimeZone(item.ends_at, browserZone, pattern), zone: browserZone };
    }
  });

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const publish = e.nativeEvent.submitter?.value === "publish";
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const start = localTime(fields.start, fields.timezone);
      const end = localTime(fields.end, fields.timezone);
      if (!fields.title.trim() || !fields.summary.trim() || !fields.description.trim()) throw new Error("Add a title, summary and description.");
      if (end <= start) throw new Error("Choose an end after the start.");
      if (!item && start < new Date()) throw new Error("Choose a future start date.");
      const shared = {
        title: fields.title.trim(), summary: fields.summary.trim(), description: fields.description.trim(),
        tags: fields.tags.split(",").map(tag => tag.trim()).filter(Boolean),
      };
      const schedule = {
        starts_at: start.toISOString(), ends_at: end.toISOString(), timezone: fields.timezone, delivery_method: delivery,
        location_name: fields.location_name || null, suburb: fields.suburb || null, state: fields.state || null,
        country: fields.country?.trim().toUpperCase() || null, join_url: fields.join_url || null,
      };
      setBusy(true);
      if (training) {
        const result = await api("/api/consultants/" + provider.id + "/courses", { method: "POST", body: {
          ...shared, delivery_default: delivery, duration_hours: (end - start) / 3600000,
          sessions: [{ ...schedule, bookings_enabled: method === "native", capacity: fields.capacity ? Number(fields.capacity) : null,
            booking_url: fields.booking_url || null, price_cents: fields.price ? Math.round(Number(fields.price) * 100) : 0,
            currency: fields.currency.trim().toUpperCase(), gst_included: !!fields.gst }],
        } });
        if (publish) {
          try {
            await api("/api/training/courses/" + result.id, { method: "PATCH", body: { status: "published" } });
          } catch {
            saved("Course saved as a draft. Publishing failed. Open Courses to retry.");
            return;
          }
        }
        saved(publish ? "Training published. You can add more sessions under Courses." : "Draft saved. Open Courses to publish or add sessions.");
      } else {
        await api(item ? "/api/events/" + item.event_id : "/api/event-submissions", {
          method: item ? "PATCH" : "POST", body: { ...shared, ...schedule,
            organizer_name: fields.organizer_name, organizer_url: fields.organizer_url, external_url: fields.external_url },
        });
        saved(item ? "Event updated." : "Event submitted for review. Track it in Submissions and enable bookings once published.");
      }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <Dialog title={training ? "Schedule training" : item ? "Edit event" : "List an event"} onClose={onClose} busy={busy} wide>
      <form onSubmit={submit} className={s.form}>
        <p className={s.muted}>{training ? "Create a course and its first session for " + provider.name + "." :
          item ? "Changes will be visible on the calendar." : "Events go through review. Once published, you can turn on free YouMine bookings in Organiser."}</p>
        <Field label={training ? "Course title" : "Event title"} name="title" defaultValue={item?.title} required maxLength={200} />
        <Field label="Short summary" name="summary" defaultValue={item?.summary} required maxLength={300} />
        <label className={s.field}>Description<textarea name="description" defaultValue={item?.description} required rows={4} maxLength={5000} /></label>
        <Field label="Tags (optional, comma separated)" name="tags" defaultValue={item?.tags?.join(", ")} maxLength={400} />
        <h3>Date and location</h3>
        <div className={s.pair}>
          <Field label="Starts" type="datetime-local" name="start" required defaultValue={initialTimes.start} />
          <Field label="Ends" type="datetime-local" name="end" required defaultValue={initialTimes.end} />
          <label className={s.field}>Time zone
            <input name="timezone" list="calendar-zones" defaultValue={initialTimes.zone} required />
            <datalist id="calendar-zones">{[...new Set(["UTC", browserZone, ...zones])].map(zone => <option key={zone} value={zone} />)}</datalist>
          </label>
          <label className={s.field}>Format<select value={delivery} onChange={e => setDelivery(e.target.value)}>
            {Object.entries(deliveryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>
        {delivery !== "online" && <div className={s.pair}>
          <Field name="location_name" label="Venue" defaultValue={item?.location_name} />
          <Field name="suburb" label="City or suburb" defaultValue={item?.suburb} />
          <Field name="state" label="State or region" defaultValue={item?.state} />
          <Field name="country" label="Country code" defaultValue={item?.country || "AU"} placeholder="AU" maxLength={3} />
        </div>}
        {(delivery !== "in_person" || item?.join_url) && <Field label="Public joining link (optional)" type="url" name="join_url" defaultValue={item?.join_url} />}
        {training ? (
          <>
            <h3>Bookings and fees</h3>
            <label className={s.field}>Registration<select value={method} onChange={e => setMethod(e.target.value)}>
              <option value="native">Review booking requests on YouMine</option>
              <option value="external">Link to an external booking page</option>
              <option value="off">Listing only</option>
            </select></label>
            {method === "native" && <Field label="Places (optional)" type="number" min="1" max="100000" name="capacity" placeholder="Unlimited" />}
            {method === "external" && <Field label="Booking link" type="url" pattern="https?://.+" name="booking_url" required />}
            <div className={s.pair}>
              <Field label="Price per person" type="number" min="0" max="9999999" step="0.01" name="price" defaultValue="0" />
              <Field label="Currency" name="currency" defaultValue="AUD" pattern="[A-Za-z]{3}" required />
            </div>
            <label><input type="checkbox" name="gst" defaultChecked /> Price includes GST</label>
            <p className={s.muted}>Leave the price at zero for free training. Collect any fees directly from attendees.</p>
          </>
        ) : (
          <>
            <h3>Organiser and links</h3>
            <Field label="Organiser" name="organizer_name" defaultValue={item?.organizer_name} />
            <Field label="Organiser website (optional)" type="url" name="organizer_url" defaultValue={item?.organizer_url} />
            <Field label="Event or external registration link (optional)" name="external_url" type="url" defaultValue={item?.external_url} />
          </>
        )}
        <ErrorNotice message={error} />
        <div className={s.formActions}>
          {training && <button className={s.secondary} type="submit" value="draft" disabled={busy}>Save draft</button>}
          <button className={s.primary} type="submit" value="publish" disabled={busy}>{busy ? "Saving…" : training ? "Publish training" : item ? "Save changes" : "Submit for review"}</button>
        </div>
      </form>
    </Dialog>
  );
}

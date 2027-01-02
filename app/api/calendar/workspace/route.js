import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { eventFields, courseFields, sessionFields, eventItem, trainingItem, missingEventBookings } from "@/lib/calendarData";

export const dynamic = "force-dynamic";

function rows(result) {
  if (result.error) throw result.error;
  return result.data || [];
}

async function attendee(db, userId) {
  const own = (table, select) => db.from(table).select("id,status,booked_at," + select)
    .eq("user_id", userId).order("booked_at", { ascending: false });
  const [events, training] = await Promise.all([
    own("event_bookings", "cancelled_title,event:events(" + eventFields + ")"),
    own("training_session_bookings", "cancelled_title:metadata->>cancelled_title,session:training_sessions(" + sessionFields +
      ",course:training_courses(" + courseFields + ",provider:consultants(id,display_name,slug)))"),
  ]);
  const eventRows = missingEventBookings(events.error) ? [] : rows(events);
  return {
    bookings: [
      ...eventRows.map(({ event, ...booking }) => ({ ...booking, type: "event", item: event ? eventItem(event) : null })),
      ...rows(training).map(({ session, ...booking }) => ({ ...booking, type: "training", item: session ? trainingItem(session) : null })),
    ],
  };
}

async function organiser(db, userId) {
  const [providers, submissions, admin, owned] = await Promise.all([
    db.from("consultants").select("id,display_name,slug,profile_type,status,claimed_by")
      .or(`user_id.eq.${userId},claimed_by.eq.${userId}`).order("display_name"),
    db.from("event_submissions").select("id,title,starts_at,status,submitted_at")
      .eq("submitted_by", userId).order("submitted_at", { ascending: false }),
    db.from("app_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    db.from("events").select(eventFields).eq("created_by", userId).order("starts_at"),
  ]);
  const profiles = rows(providers);
  const events = rows(owned);
  const [courses, registrations] = await Promise.all([
    profiles.length ? db.from("training_courses")
      .select(courseFields + ",sessions:training_sessions(" + sessionFields + ",requests:training_session_bookings(status))")
      .in("consultant_id", profiles.map(p => p.id)).order("title") : { data: [] },
    db.from("event_bookings").select("event_id,status,events!inner(created_by)").eq("events.created_by", userId),
  ]);
  const supported = !missingEventBookings(registrations.error);
  const byEvent = new Map();
  for (const booking of supported ? rows(registrations) : []) {
    if (!byEvent.has(booking.event_id)) byEvent.set(booking.event_id, []);
    byEvent.get(booking.event_id).push({ status: booking.status });
  }
  const offers = rows(courses);
  const training = offers.flatMap(({ sessions, ...course }) =>
    (sessions || []).map(({ requests, ...session }) => ({
      ...trainingItem({ ...session, course: { ...course, provider: profiles.find(p => p.id === course.consultant_id) } }),
      requests, canCancelListing: supported,
    }))
  );
  return {
    isAdmin: !!admin.data,
    canSubmit: profiles.some(p => p.claimed_by === userId && p.status === "approved" && ["creator", "consultant", "both"].includes(p.profile_type)),
    providers: profiles.map(({ id, display_name }) => ({ id, name: display_name || "My profile" })),
    submissions: rows(submissions),
    courses: offers.map(({ id, consultant_id, title, status, sessions }) => ({ id, consultant_id, title, status, count: sessions?.length || 0 })),
    listings: [...events.map(event => ({ ...eventItem(event), requests: byEvent.get(event.id) || [] })), ...training],
    eventBookingsReady: supported,
  };
}

export async function GET(request) {
  const db = await supabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    const view = new URL(request.url).searchParams.get("view");
    const result = await (view === "organiser" ? organiser : attendee)(db, user.id);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("What's On workspace:", error.message);
    return Response.json({ error: "Could not load your listings and bookings. Please try again." }, { status: 500 });
  }
}

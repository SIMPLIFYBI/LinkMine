import { after } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { isUuid } from "@/lib/consultantUrls";
import { notifyCalendarBooking } from "@/lib/emails/calendarBooking";

export const dynamic = "force-dynamic";

function reply(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
const fail = (error, code) => reply({ error }, code);

async function context(params) {
  const { id } = await params;
  if (!isUuid(id)) return { error: fail("Invalid event.", 400) };
  const db = await supabaseServerClient();
  const [{ data: event, error }, { data: { user } }] = await Promise.all([
    db.from("events").select("*").eq("id", id).maybeSingle(),
    db.auth.getUser(),
  ]);
  if (error || !event) return { error: fail("Event unavailable.", 404) };
  const canManage = !!user && (event.created_by === user.id || !!(await db.from("app_admins")
    .select("user_id").eq("user_id", user.id).maybeSingle()).data);
  if (!canManage && event.status !== "published") return { error: fail("Event unavailable.", 404) };
  return { db, event, user, canManage, supported: "bookings_enabled" in event };
}

export async function GET(_request, { params }) {
  const { error, db, event, user, canManage, supported } = await context(params);
  if (error) return error;
  let bookings = [];
  if (user && supported) {
    let query = db.from("event_bookings")
      .select("id,event_id,user_id,booking_name,booking_email,booking_phone,booked_at,status,notes")
      .eq("event_id", event.id).order("booked_at");
    if (!canManage) query = query.eq("user_id", user.id);
    const result = await query;
    if (result.error) return fail("Could not load bookings.", 500);
    bookings = result.data || [];
  }
  const availability = event.bookings_enabled
    ? (await db.rpc("calendar_availability", { p_kind: "event", p_id: event.id })).data : null;
  return reply({
    supported, canManage, availability,
    session: { bookings_enabled: !!event.bookings_enabled, status: event.status, starts_at: event.starts_at,
      capacity: canManage ? event.capacity : undefined },
    currentBooking: bookings.find(b => b.user_id === user?.id) || null,
    bookings: canManage ? bookings : undefined,
  });
}

async function mutate(request, params, create) {
  const { error, db, event, user, canManage, supported } = await context(params);
  if (error) return error;
  if (!user?.email) return fail("Sign in to manage bookings.", 401);
  if (!supported) return fail("YouMine bookings are not available for this event.", 409);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid request.", 400);
  if (!create && body.action === "settings") {
    if (!canManage) return fail("Only the organiser can change settings.", 403);
    const { capacity, enabled } = body;
    if (typeof enabled !== "boolean" || (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000))) {
      return fail("Enter a whole number of places or leave it blank.", 400);
    }
    const result = await db.from("events").update({ bookings_enabled: enabled, capacity, updated_by: user.id,
      updated_at: new Date().toISOString() }).eq("id", event.id).select("id").single();
    if (result.error) return fail(result.error.code === "P0001" ? result.error.message : "Could not save registration settings.", 409);
    return reply({ ok: true });
  }

  if (!create && (!isUuid(body.id) || !["confirmed", "waitlisted", "cancelled"].includes(body.status))) {
    return fail("Invalid booking update.", 400);
  }
  const name = String(body.bookingName || "").trim().slice(0, 120) || String(user.user_metadata?.full_name || user.email).trim().slice(0, 120);
  const { data, error: mutationError } = await db.rpc("change_event_booking", {
    p_event: event.id, p_booking: create ? null : body.id, p_status: create ? "pending" : body.status,
    p_previous: create ? null : body.previous, p_name: name,
    p_notes: String(body.notes || "").trim().slice(0, 1000), p_phone: String(body.bookingPhone || "").trim().slice(0, 50),
  });
  if (mutationError) {
    if (mutationError.code === "42501") return fail("This booking is unavailable.", 403);
    return fail(mutationError.code === "P0001" ? mutationError.message : "Could not update this booking.", 409);
  }
  const booking = Array.isArray(data) ? data[0] : data;
  after(() => notifyCalendarBooking({ to: booking.booking_email, title: event.title, status: booking.status }));
  return reply({ booking }, create ? 201 : 200);
}

export const POST = (request, { params }) => mutate(request, params, true);
export const PATCH = (request, { params }) => mutate(request, params, false);

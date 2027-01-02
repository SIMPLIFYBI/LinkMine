import { after } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { isUuid } from "@/lib/consultantUrls";
import { notifyCalendarBooking } from "@/lib/emails/calendarBooking";

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!isUuid(body?.id) || !["event", "training"].includes(body?.type)) {
    return Response.json({ error: "Choose a listing to cancel." }, { status: 400 });
  }
  const db = await supabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  // The database verifies ownership and cancels the date and active bookings together.
  const { data, error } = await db.rpc("cancel_calendar_listing", { p_kind: body.type, p_id: body.id });
  if (error) {
    if (error.code === "42501") return Response.json({ error: "Date unavailable. Refresh and try again." }, { status: 403 });
    return Response.json({ error: "Could not cancel this date. Your listings and bookings are unchanged." }, { status: 409 });
  }
  after(async () => {
    for (let index = 0; index < data.length; index += 5) {
      await Promise.all(data.slice(index, index + 5).map(({ recipient, listing_title }) =>
        notifyCalendarBooking({ to: recipient, title: listing_title, cancelledListing: true })));
    }
  });
  return Response.json({ ok: true });
}

import { NextResponse } from "next/server";
import { supabasePublicServer } from "@/lib/supabasePublicServer";
import { eventFields, courseFields, sessionFields, eventItem, trainingItem } from "@/lib/calendarData";
import { compareDates } from "@/lib/whatsOn.mjs";

export const runtime = "nodejs";

function readDate(raw) {
  return raw && Number.isFinite(Date.parse(raw)) ? new Date(raw).toISOString() : null;
}

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const from = readDate(params.get("from"));
  const to = readDate(params.get("to"));
  if (!from || !to || from >= to) return NextResponse.json({ error: "Invalid calendar range." }, { status: 400 });
  const requested = (params.get("types") || "").toLowerCase().split(",").map(t => t.trim());
  const valid = ["event", "training"].filter(t => requested.includes(t));
  const types = valid.length ? valid : ["event", "training"];
  const selectedRegion = params.get("region")?.toUpperCase();
  const region = ["AU", "INTL"].includes(selectedRegion) ? selectedRegion : "ALL";

  // Both feeds use the same half-open interval, including listings that start before this month.
  function within(query) {
    let scoped = query.lt("starts_at", to).gt("ends_at", from).order("starts_at");
    if (region === "AU") scoped = scoped.eq("country", "AU");
    if (region === "INTL") scoped = scoped.neq("country", "AU");
    return scoped;
  }

  try {
    const db = supabasePublicServer();
    const [events, sessions] = await Promise.all([
      types.includes("event") && within(db.from("events").select(eventFields).eq("status", "published")),
      types.includes("training") && within(db.from("training_sessions")
        .select(sessionFields + ",course:training_courses!inner(" + courseFields + ",provider:consultants(id,display_name,slug,metadata))")
        .eq("status", "scheduled").eq("course.status", "published")),
    ]);
    if (events.error || sessions.error) throw events.error || sessions.error;
    const items = [...(events.data || []).map(eventItem), ...(sessions.data || []).map(trainingItem)].sort(compareDates);
    return NextResponse.json({ filters: { types, region, from, to }, items });
  } catch (error) {
    console.error("Calendar load failed", error.message);
    return NextResponse.json({ error: "Could not load the calendar. Try again." }, { status: 500 });
  }
}

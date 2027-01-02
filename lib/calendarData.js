import { pickConsultantLogoUrl } from "@/lib/consultantLogo";

const schedule = "id,starts_at,ends_at,timezone,delivery_method,location_name,address_line1,address_line2,suburb,state,postcode,country,join_url,status";
export const eventFields = schedule + ",title,summary,description,external_url,organizer_name,organizer_url,tags";
export const sessionFields = schedule + ",course_id,bookings_enabled,availability_display,booking_url,price_cents,currency,gst_included";
export const courseFields = "id,consultant_id,title,summary,description,tags,status,level,duration_hours";

export function eventItem(event) {
  return { ...event, id: "event-" + event.id, event_id: event.id, type: "event" };
}

export function trainingItem({ course, ...session }) {
  const provider = course?.provider;
  return {
    ...session, id: "training-" + session.id, session_id: session.id, type: "training",
    title: course?.title || "Training session", summary: course?.summary, description: course?.description,
    tags: course?.tags || [], level: course?.level, duration_hours: course?.duration_hours,
    consultant_id: course?.consultant_id, course_status: course?.status,
    provider_name: provider?.display_name || provider?.metadata?.display_name || null,
    provider_slug: provider?.slug, provider_logo_url: pickConsultantLogoUrl(provider?.metadata),
  };
}

// The calendar stays usable until the optional event booking migration is installed.
export function missingEventBookings(error) {
  return ["PGRST205", "PGRST200", "42P01"].includes(error?.code) && /event_bookings/.test(error.message);
}

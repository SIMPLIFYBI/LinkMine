import { perthToday } from "./jobAvailability.mjs";
// Public postings require a category. They can omit the more specific service.
export function queryHomeJobs(sb, market, now, start = 0, size = 200) {
  const fields = "id,title,location,company,close_date,service:services(name,slug)";
  const allMarkets = market === "both";
  const category = allMarkets ? "service_categories" : "service_categories!inner";
  const query = sb.from("jobs")
    .select(`${fields},category:${category}(name,slug,market)`)
    .eq("status", "open")
    .in("listing_type", ["Public", "Both"])
    .gte("close_date", perthToday(now))
    .order("created_at", { ascending: false })
    .order("id")
    .range(start, start + size - 1);
  return allMarkets ? query : query.eq("category.market", market);
}

export async function loadHomeJobs(sb, market, now) {
  const size = 200;
  const rows = [];
  for (let start = 0; ; start += size) {
    const { data, error } = await queryHomeJobs(sb, market, now, start, size);
    if (error) throw error;
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export function queryHomeDates(sb, type, now) {
  const fields = "id,starts_at,timezone,delivery_method,location_name,suburb,state";
  const query = type === "training"
    ? sb.from("training_sessions")
        .select(`${fields},training_courses!inner(id,title)`)
        .eq("status", "scheduled")
        .eq("training_courses.status", "published")
    : sb.from("events").select(`${fields},title`).eq("status", "published");
  return query.gte("starts_at", now.toISOString()).order("starts_at").limit(6);
}

// Drop stale entries even when a cached response crosses the start time.
export function upcomingDates(events, sessions, now) {
  const seenCourses = new Set();
  return [...events, ...sessions]
    .filter((row) => Date.parse(row.starts_at) >= now.getTime())
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .flatMap((row) => {
      const course = row.training_courses;
      if (course && seenCourses.has(course.id)) return [];
      if (course) seenCourses.add(course.id);
      const title = course?.title || row.title;
      if (!title) return [];
      const type = course ? "training" : "event";
      const params = new URLSearchParams({ item: `${type}-${row.id}`, start: row.starts_at });
      const place = row.delivery_method === "online" ? "Online"
        : [row.suburb, row.state].filter(Boolean).join(", ") || row.location_name;
      return [{
        title, type: course ? "Training" : "Event",
        href: `/whats-on?${params}`,
        detail: [course ? "Training" : "Event", place].filter(Boolean).join(" · "),
        date: row.starts_at,
        timezone: row.timezone,
      }];
    });
}

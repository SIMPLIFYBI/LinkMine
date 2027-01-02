// The calendar follows the visitor's clock. Move by local dates, never by 24-hour intervals.
export const deliveryLabels = { in_person: "In person", online: "Online", hybrid: "Hybrid" };
export const statusLabels = { pending: "Requested", confirmed: "Confirmed", waitlisted: "Waitlisted", cancelled: "Cancelled" };
export const kindLabel = (item) => item.type === "training" ? "Training" : "Event";
const pad = n => String(n).padStart(2, "0");
export const dayKey = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
export const fromKey = key => new Date(key + "T00:00:00");
export const shiftDay = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
export const monthStart = (date, by = 0) => new Date(date.getFullYear(), date.getMonth() + by, 1);
export const monthTitle = date => date.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
export const longDay = date => date.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
export const timeOf = iso => new Date(iso).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
export const dateOf = iso => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
export const firstDay = item => dayKey(new Date(item.starts_at));
export const lastDay = item => dayKey(new Date(Math.max(Date.parse(item.starts_at), Date.parse(item.ends_at || item.starts_at) - 1)));
export const isOnDay = (item, day) => firstDay(item) <= day && lastDay(item) >= day;
export const compareDates = (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.title.localeCompare(b.title);

export function calendarRange(month) {
  const first = monthStart(month);
  const next = monthStart(month, 1);
  const from = shiftDay(first, -((first.getDay() + 6) % 7));
  const to = shiftDay(next, (8 - next.getDay()) % 7);
  const days = [];
  for (let date = from; date < to; date = shiftDay(date, 1)) days.push(date);
  return { from, to, days };
}

// Pack clipped spans into the first non-overlapping row. Every hidden item is reachable
// from the count on each day that it covers, even when a week is very busy.
export function calendarWeeks(days, items, maxRows = 3) {
  const weeks = [];
  const spans = items.map(item => ({ item, start: firstDay(item), end: lastDay(item) }));
  for (let i = 0; i < days.length; i += 7) {
    const cells = days.slice(i, i + 7).map(date => ({ date, key: dayKey(date), items: [], more: 0 }));
    const segments = [];
    const rows = [];
    const overlapping = spans.filter(s => s.start <= cells[6].key && s.end >= cells[0].key);
    overlapping.sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end) || compareDates(a.item, b.item));
    for (const { item, start, end } of overlapping) {
      const left = cells.findIndex(cell => cell.key >= start);
      const right = cells.findLastIndex(cell => cell.key <= end);
      let row = rows.findIndex(last => last < left);
      if (row < 0) row = rows.length;
      rows[row] = right;
      for (const cell of cells.slice(left, right + 1)) {
        cell.items.push(item);
        if (row >= maxRows) cell.more++;
      }
      if (row < maxRows) segments.push({ item, left, right, row, before: start < cells[0].key, after: end > cells[6].key });
    }
    weeks.push({ cells, segments });
  }
  return weeks;
}

export function locationOf(item) {
  if (item.delivery_method === "online") return "Online";
  const place = [item.location_name, item.suburb, item.state, item.country].filter(Boolean);
  return [...new Set(place)].join(", ") || "Location to come";
}
export function timeRange(item) {
  const end = item.ends_at;
  if (!end) return timeOf(item.starts_at);
  const different = firstDay(item) !== dayKey(new Date(end));
  return timeOf(item.starts_at) + " – " + (different ? dateOf(end) + ", " : "") + timeOf(end);
}

export function filterListings(items, { type, region, delivery, search }) {
  const terms = search?.toLowerCase().trim().split(/\s+/).filter(Boolean) || [];
  return items.filter(item => {
    if (type && item.type !== type) return false;
    if (delivery && delivery !== item.delivery_method) return false;
    if (region) {
      const country = (item.country || "").trim().toUpperCase();
      const local = ["AU", "AUS", "AUSTRALIA"].includes(country);
      if (!country || local !== (region === "AU")) return false;
    }
    const text = [item.title, item.summary, item.organizer_name, item.provider_name, item.location_name,
      item.suburb, item.state, item.country, deliveryLabels[item.delivery_method], ...(item.tags || [])].join(" ").toLowerCase();
    return terms.every(term => text.includes(term));
  });
}

export function listingPath(item) {
  return "/whats-on?" + new URLSearchParams({ item: item.id, start: item.starts_at });
}

export function webUrl(url) {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
  } catch { return ""; }
}

export function calendarFile(item, origin, now = new Date()) {
  const stamp = value => new Date(value).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const escape = value => String(value || "").replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
  const encoder = new TextEncoder();
  const fold = line => {
    let size = 0, result = "";
    for (const char of line) {
      const bytes = encoder.encode(char).length;
      if (size + bytes > 75) { result += "\r\n "; size = 1; }
      result += char;
      size += bytes;
    }
    return result;
  };
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//YouMine//Whats On//EN", "BEGIN:VEVENT",
    "UID:" + escape(item.id) + "@youmine.io", "DTSTAMP:" + stamp(now), "DTSTART:" + stamp(item.starts_at),
    ...(item.ends_at ? ["DTEND:" + stamp(item.ends_at)] : []),
    "SUMMARY:" + escape(item.title), "LOCATION:" + escape(locationOf(item)),
    "DESCRIPTION:" + escape(item.summary), "URL:" + origin + listingPath(item),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

export function attendeeCsv(rows) {
  function field(value) {
    const text = String(value ?? "").replace(/[\r\n]+/g, " ");
    const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return [["Name", "Email", "Phone", "Status", "Requested (UTC)", "Notes"],
    ...rows.map(b => [b.booking_name, b.booking_email, b.booking_phone, b.status, b.booked_at, b.notes])]
    .map(row => row.map(field).join(",")).join("\r\n");
}

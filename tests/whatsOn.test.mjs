import test from "node:test";
import assert from "node:assert/strict";
import {
  attendeeCsv, calendarFile, calendarRange, calendarWeeks, dayKey, filterListings,
  fromKey, isOnDay, lastDay, listingPath, monthStart, shiftDay, webUrl,
} from "../lib/whatsOn.mjs";
import { computeTrainingAvailability } from "../lib/trainingBookings.js";

const event = {
  id: "event-expo", type: "event", title: "Resources Expo", tags: ["Exploration"],
  starts_at: "2026-12-29T09:00:00", ends_at: "2027-01-05T00:00:00",
  delivery_method: "in_person", country: "Australia", suburb: "Perth",
};

test("calendar covers whole Monday to Sunday weeks, even over a year boundary", () => {
  const jan = calendarRange(fromKey("2027-01-01"));
  assert.equal(dayKey(jan.from), "2026-12-28");
  assert.equal(dayKey(jan.to), "2027-02-01");
  assert.equal(jan.days.length, 35);
  assert.equal(calendarRange(fromKey("2027-02-01")).days.length, 28);
  assert.equal(calendarRange(fromKey("2027-05-01")).days.length, 42);
  assert.equal(dayKey(monthStart(fromKey("2027-01-31"), 1)), "2027-02-01");
  assert.equal(dayKey(shiftDay(fromKey("2028-02-28"), 1)), "2028-02-29");
});

test("whole days in the viewer's time zone survive daylight saving changes", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Australia/Sydney";
    const day = fromKey("2027-10-03");
    const next = shiftDay(day, 1);
    assert.equal(dayKey(next), "2027-10-04");
    assert.equal(next.getHours(), 0);
    assert.equal(next - day, 23 * 3600000);
    assert.equal(lastDay({ ...event, ends_at: next.toISOString() }), dayKey(day));
  } finally {
    if (previous == null) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("a multi-day listing continues into the next week, ending exclusively at midnight", () => {
  const { days } = calendarRange(fromKey("2027-01-01"));
  const [first, second] = calendarWeeks(days, [event]);
  assert.deepEqual(first.segments, [{ item: event, left: 1, right: 6, row: 0, before: false, after: true }]);
  assert.deepEqual(second.segments, [{ item: event, left: 0, right: 0, row: 0, before: true, after: false }]);
  assert.equal(isOnDay(event, "2027-01-01"), true);
  assert.equal(isOnDay(event, "2027-01-05"), false);
});

test("all overlapping listings remain reachable from the day and free lanes are reused", () => {
  const { days } = calendarRange(fromKey("2027-01-01"));
  const busy = Array.from({ length: 4 }, (_, i) => ({ ...event, id: "training-" + i, type: "training",
    starts_at: "2027-01-01T08:30:00", ends_at: "2027-01-02T10:00:00" }));
  const later = { ...event, id: "later", starts_at: "2027-01-03T09:00:00", ends_at: "2027-01-03T17:00:00" };
  const [week] = calendarWeeks(days, [...busy, later, event]);
  assert.equal(week.cells[4].items.length, 5);
  assert.equal(week.cells[4].more, 2);
  assert.equal(week.cells[5].more, 2);
  assert.equal(week.cells[6].more, 0);
  assert.equal(week.segments.find(s => s.item === later).row, 1);
});

test("combined search filters match country aliases, provider, format and tags", () => {
  const training = { ...event, type: "training", country: "CA", delivery_method: "online", provider_name: "MineCo" };
  const all = [event, training];
  assert.deepEqual(filterListings(all, { search: "expo   EXPLORATION", region: "AU" }), [event]);
  assert.deepEqual(filterListings(all, { search: "mineco", delivery: "online", region: "INTL" }), [training]);
  assert.deepEqual(filterListings(all, { type: "training", region: "AU" }), []);
});

test("shared links preserve the exact offset and calendar downloads escape and fold UTF-8", () => {
  const item = { ...event, starts_at: "2026-12-29T09:00:00+08:00", title: "Café ".repeat(35), summary: "A; B,\nEND:VEVENT" };
  const origin = "https://example.test";
  const url = new URL(listingPath(item), origin);
  assert.equal(url.searchParams.get("start"), item.starts_at);
  assert.equal(url.searchParams.get("item"), item.id);
  const file = calendarFile(item, origin);
  assert.ok(file.split("\r\n").every(line => Buffer.byteLength(line) <= 75));
  const unfolded = file.replaceAll("\r\n ", "");
  assert.ok(unfolded.includes("SUMMARY:" + item.title));
  assert.ok(unfolded.includes("DTSTART:20261229T010000Z"));
  assert.ok(unfolded.includes("DESCRIPTION:A\\; B\\,\\nEND:VEVENT"));
  assert.equal(file.split("\r\nEND:VEVENT").length, 2);
  assert.equal(webUrl("javascript:alert(1)"), "");
  assert.equal(webUrl("https://example.test"), origin + "/");
});

test("CSV exports preserve quotes without allowing user input to start a formula", () => {
  const csv = attendeeCsv([{ booking_name: 'Jo "Lee"', booking_phone: "+61400", notes: "\n=SUM(1,2)" }]);
  assert.equal(csv.split("\r\n").length, 2);
  assert.ok(csv.includes('"Jo ""Lee"""'));
  assert.ok(csv.includes('"\'+61400"'));
  assert.ok(csv.includes('"\' =SUM(1,2)"'));
});

test("unlimited training capacity and unknown counts never look sold out", () => {
  assert.equal(computeTrainingAvailability({ capacity: null }, 7).remainingPlaces, null);
  assert.equal(computeTrainingAvailability({ capacity: 5 }, null).remainingPlaces, null);
  assert.equal(computeTrainingAvailability({ capacity: 5 }, 5).hasAvailability, false);
  assert.equal(computeTrainingAvailability({ capacity: 5 }, 4).remainingPlaces, 1);
});

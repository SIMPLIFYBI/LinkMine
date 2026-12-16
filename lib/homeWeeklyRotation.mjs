const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONDAY_OFFSET_MS = 3 * 24 * 60 * 60 * 1000;

export function homeWeek(date = new Date()) {
  return Math.floor((date.getTime() + MONDAY_OFFSET_MS) / WEEK_MS);
}

export function selectWeeklyItems(items, week, limit = 3) {
  const count = Math.min(limit, items.length);
  if (count <= 0) return [];

  const step = items.length > count ? count : 1;
  const start = ((week * step) % items.length + items.length) % items.length;
  return Array.from({ length: count }, (_, index) => items[(start + index) % items.length]);
}
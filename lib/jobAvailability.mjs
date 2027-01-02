// Jobs close at the end of their close_date in Perth, the board's home time zone.
// A job with close_date 2027-01-02 stays open until 23:59:59 on 2 January, Perth time.
export const JOB_TIME_ZONE = "Australia/Perth";

const perthDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: JOB_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Today's date in Perth as YYYY-MM-DD, for comparing with the close_date column.
export function perthToday(now = new Date()) {
  return perthDateFormatter.format(now);
}

export function isPastCloseDate(closeDate, now = new Date()) {
  if (!closeDate) return false;
  return String(closeDate).slice(0, 10) < perthToday(now);
}

// "open" jobs accept contact. "paused" and "closed" jobs keep their page but hide contact options.
export function getJobAvailability(job, now = new Date()) {
  if (!job) return "closed";
  if (job.status === "closed" || isPastCloseDate(job.close_date, now)) return "closed";
  if (job.status === "open") return "open";
  if (job.status === "paused") return "paused";
  return "closed";
}

export function isJobOpen(job, now = new Date()) {
  return getJobAvailability(job, now) === "open";
}

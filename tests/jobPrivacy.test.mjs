import assert from "node:assert/strict";
import test from "node:test";
import { getJobAvailability, isPastCloseDate, perthToday } from "../lib/jobAvailability.mjs";
import { hasRedactedContactDetails, redactContactDetails } from "../lib/contactRedaction.mjs";

test("Perth date rolls over at Perth midnight, not UTC midnight", () => {
  // 15:59 UTC is 23:59 in Perth (UTC+8, no daylight saving).
  assert.equal(perthToday(new Date("2027-01-02T15:59:59Z")), "2027-01-02");
  assert.equal(perthToday(new Date("2027-01-02T16:00:00Z")), "2027-01-03");
  // 07:00 UTC on 2 January is already the afternoon of 2 January in Perth.
  assert.equal(perthToday(new Date("2027-01-01T17:00:00Z")), "2027-01-02");
});

test("a job stays open through its closing date in Perth", () => {
  const job = { status: "open", close_date: "2027-01-02" };
  assert.equal(getJobAvailability(job, new Date("2027-01-02T15:59:59Z")), "open");
  assert.equal(getJobAvailability(job, new Date("2027-01-02T16:00:00Z")), "closed");
  assert.equal(isPastCloseDate("2027-01-01", new Date("2027-01-01T20:00:00Z")), true);
});

test("closed, paused and unknown statuses never count as open", () => {
  const future = "2099-01-01";
  assert.equal(getJobAvailability({ status: "closed", close_date: future }), "closed");
  assert.equal(getJobAvailability({ status: "paused", close_date: future }), "paused");
  assert.equal(getJobAvailability({ status: "paused", close_date: "2000-01-01" }), "closed");
  assert.equal(getJobAvailability({ status: "pending", close_date: future }), "closed");
  assert.equal(getJobAvailability(null), "closed");
});

test("emails and phone numbers in descriptions are hidden", () => {
  const text = [
    "Send CVs to Jane.Doe+jobs@mine-co.com.au or call 0412 345 678.",
    "Office (08) 9123 4567, mobile +61 412 345 678, UK +44 20 7946 0958.",
    "Free call 1300 123 456 or 1800-123-456. Dotted 0412.345.678.",
  ].join("\n");
  const redacted = redactContactDetails(text);
  for (const secret of ["Jane.Doe", "mine-co", "0412", "9123", "412 345", "7946", "1300", "1800"]) {
    assert.ok(!redacted.includes(secret), `${secret} leaked in: ${redacted}`);
  }
  assert.ok(redacted.includes("[email hidden]"));
  assert.ok(redacted.includes("[phone hidden]"));
  assert.ok(hasRedactedContactDetails(redacted));
});

test("ordinary job text is left alone", () => {
  const text = "FIFO 8/6 roster, $120,000 - $150,000 + super. FY2025-2026 budget. 10,000 tpd plant. Level 3, 0.5 FTE. Start 01/02/2027.";
  assert.equal(redactContactDetails(text), text);
  assert.equal(hasRedactedContactDetails(text), false);
  assert.equal(redactContactDetails(null), "");
});

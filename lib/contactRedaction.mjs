// Hide email addresses and phone numbers typed into free text, such as job descriptions.
// Keep these patterns in step with public.redact_contact_details() in
// db/migrations/20270102_02_talent_public_ids_and_job_redaction.sql, which redacts the same text in the database.

export const EMAIL_PLACEHOLDER = "[email hidden]";
export const PHONE_PLACEHOLDER = "[phone hidden]";

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// 1300 / 1800 numbers: 1300 123 456, 1800-123-456.
const AU_SERVICE_PATTERN = /\b1[38]00(?:[ .-]?\d){6}\b/g;
// Numbers starting with +, (0 or 0, with 8 to 15 digits in total:
// 0412 345 678, (08) 9123 4567, +61 412 345 678, +44 20 7946 0958.
const PHONE_PATTERN = /(?:\+\d|\(0|\b0)(?:[ ().-]{0,2}\d){7,14}/g;

export function redactContactDetails(text) {
  if (typeof text !== "string" || !text) return text ?? "";
  return text
    .replace(EMAIL_PATTERN, EMAIL_PLACEHOLDER)
    .replace(AU_SERVICE_PATTERN, PHONE_PLACEHOLDER)
    .replace(PHONE_PATTERN, PHONE_PLACEHOLDER);
}

export function hasRedactedContactDetails(text) {
  return typeof text === "string" && (text.includes(EMAIL_PLACEHOLDER) || text.includes(PHONE_PLACEHOLDER));
}

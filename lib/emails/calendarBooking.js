import { sendEmail } from "@/lib/emailPostmark";
import { emailButton, buildEmailLayout, escapeHtml } from "./emailLayout";
import { siteUrl } from "@/lib/siteUrl";
import { statusLabels } from "@/lib/whatsOn.mjs";

export async function notifyCalendarBooking({ to, title, status, cancelledListing = false }) {
  const heading = cancelledListing ? "Date cancelled" : "Event booking";
  const subject = cancelledListing ? "YouMine · Date cancelled" : "YouMine booking · " + statusLabels[status];
  const summary = cancelledListing ? "The organiser has cancelled " + title + ". Your booking has been cancelled." :
    title + " · " + statusLabels[status];
  const href = siteUrl("/whats-on?view=bookings");
  try {
    const result = await sendEmail({
      to, subject,
      text: summary + "\nView my bookings on YouMine\n" + href,
      html: buildEmailLayout({
        title: heading, eyebrow: "What’s On", preheader: summary,
        content: "<p>" + escapeHtml(summary) + "</p>" + emailButton({ href, label: "View my bookings" }),
      }),
    });
    if (!result.ok) console.error("Could not send booking update.");
  } catch { console.error("Could not send booking update."); }
}

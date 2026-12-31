// Save every contact, update status after email, and raise rate-limit to 6 per 24h.
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { ServerClient as Postmark } from "postmark";
import { siteUrl } from "@/lib/siteUrl";
import { consultantPublicUrl } from "@/lib/consultantUrls";
import { buildContactConsultantEmail } from "@/lib/emails/contactConsultant";
import { getBlockedUserMessage, isBlockedEmail } from "@/lib/blockedUsers";

const POSTMARK_TOKEN = process.env.POSTMARK_TOKEN || process.env.POSTMARK_SERVER_TOKEN;
const FROM_EMAIL = process.env.POSTMARK_FROM_EMAIL || "info@youmine.com.au";
const FROM_NAME = process.env.POSTMARK_FROM_NAME || "YouMine";
const MONITORING_EMAIL = (process.env.CONTACT_MONITOR_EMAIL || "info@youmine.com.au").trim().toLowerCase();

export async function POST(req, { params }) {
  try {
    const { consultantId } = await params;
    if (!consultantId) {
      return NextResponse.json({ error: "Missing consultantId" }, { status: 400 });
    }

    const sb = await supabaseServerClient();
    const { data: auth } = await sb.auth.getUser();
    const user = auth?.user;
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (isBlockedEmail(user.email)) {
      return NextResponse.json({ error: getBlockedUserMessage() }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const {
      subject = "",
      message = "",
      name = "",
      email = "",
      phone = "",
      location = "",
      budget = "",
      job_id = null, // optional
      source = "contact_modal",
    } = body || {};

    if (!subject.trim() || !message.trim()) {
      return NextResponse.json({ error: "Subject and message are required." }, { status: 400 });
    }

    // Validate consultant contactability
    const { data: consultant, error: cErr } = await sb
      .from("consultants")
      .select("id, slug, display_name, contact_email, visibility, status, profile_type")
      .eq("id", consultantId)
      .maybeSingle();

    if (cErr || !consultant) {
      return NextResponse.json({ error: "Consultant not found" }, { status: 404 });
    }
    if (consultant.visibility !== "public" || consultant.status !== "approved") {
      return NextResponse.json({ error: "Consultant is not publicly contactable" }, { status: 403 });
    }
    if (!["consultant", "both"].includes(String(consultant.profile_type || "consultant"))) {
      return NextResponse.json({ error: "Consultant is not publicly contactable" }, { status: 403 });
    }

    const toEmail = consultant.contact_email;
    if (!toEmail) {
      return NextResponse.json({ error: "Consultant has no contact email set" }, { status: 400 });
    }

    // Rate limit: 6 per sender → same consultant in last 24h
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count: recentCount } = await sb
      .from("consultant_contacts")
      .select("id", { count: "exact", head: true })
      .eq("sender_user_id", user.id)
      .eq("consultant_id", consultantId)
      .gte("created_at", since24h);

    if (typeof recentCount === "number" && recentCount >= 6) {
      return NextResponse.json(
        { error: "You’ve reached the daily contact limit for this consultant. Please try again later." },
        { status: 429 }
      );
    }

    const profileUrl = consultantPublicUrl(req, consultant, siteUrl);
    const sender = {
      name: name?.trim() || user.user_metadata?.full_name || user.email,
      email: (email?.trim() || user.email || "").toLowerCase(),
      phone: (phone || "").trim(),
    };

    if (isBlockedEmail(sender.email)) {
      return NextResponse.json({ error: getBlockedUserMessage() }, { status: 403 });
    }

    const referrer = req.headers.get("referer") || null;
    const utm = {};

    // 1) Persist the contact first
    const { data: inserted, error: insertErr } = await sb
      .from("consultant_contacts")
      .insert([
        {
          consultant_id: consultantId,
          sender_user_id: user.id,
          subject: subject.trim(),
          message: message.trim(),
          name: sender.name,
          email: sender.email,
          phone: sender.phone,
          location: (location || "").trim(),
          budget: (budget || "").trim(),
          job_id,
          status: "pending",
          source,
          referrer,
          utm,
          meta: {},
        },
      ])
      .select("id")
      .single();

    if (insertErr) {
      return NextResponse.json({ error: "Failed to record contact" }, { status: 500 });
    }

    if (!POSTMARK_TOKEN || !FROM_EMAIL) {
      await sb
        .from("consultant_contacts")
        .update({ status: "failed", delivery_provider: "postmark" })
        .eq("id", inserted.id)
        .eq("sender_user_id", user.id);
      return NextResponse.json({ error: "Email service not configured" }, { status: 500 });
    }

    const { HtmlBody, TextBody } = buildContactConsultantEmail({
      consultantName: consultant.display_name || "Consultant",
      toEmail,
      subject: subject.trim(),
      message: message.trim(),
      location: (location || "").trim(),
      budget: (budget || "").trim(),
      profileUrl,
      sender,
    });

    // 2) Try to send email and update status
    try {
      const client = new Postmark(POSTMARK_TOKEN);
      const monitoringEmail = MONITORING_EMAIL && MONITORING_EMAIL !== String(toEmail || "").trim().toLowerCase()
        ? MONITORING_EMAIL
        : undefined;

      const sendRes = await client.sendEmail({
        From: `${FROM_NAME} <${FROM_EMAIL}>`,
        To: toEmail,
        Bcc: monitoringEmail,
        Subject: `YouMine enquiry: ${subject.trim()}`,
        HtmlBody,
        TextBody,
        MessageStream: "outbound",
        ReplyTo: sender.email,
        TrackOpens: true,
      });

      await sb
        .from("consultant_contacts")
        .update({
          status: "sent",
          delivery_provider: "postmark",
          delivery_message_id: sendRes.MessageID || null,
        })
        .eq("id", inserted.id)
        .eq("sender_user_id", user.id);

      return NextResponse.json({ ok: true, id: inserted.id, messageId: sendRes.MessageID || null });
    } catch (mailErr) {
      await sb
        .from("consultant_contacts")
        .update({ status: "failed", delivery_provider: "postmark" })
        .eq("id", inserted.id)
        .eq("sender_user_id", user.id);

      console.error("Postmark send failed:", mailErr);
      return NextResponse.json({ error: "Failed to send message" }, { status: 502 });
    }
  } catch (err) {
    console.error("Contact route error:", err);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
import "server-only";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import { getSupabaseServiceRoleKey } from "@/lib/supabaseEnv";

// email_logs is server-side only: RLS is on and anon/authenticated have no access,
// so every read and write goes through the service role.
function emailLogClient() {
  if (!getSupabaseServiceRoleKey()) {
    console.warn("[trackEmail] SUPABASE_SERVICE_ROLE_KEY is not set; email_logs is unavailable.");
    return null;
  }
  return supabaseAdminClient();
}

export async function shouldSendEmail({ recipient, emailType, relatedId }) {
  try {
    const sb = emailLogClient();
    if (!sb) return true; // fail open — send if unsure

    const { data, error } = await sb
      .from("email_logs")
      .select("id")
      .eq("recipient", recipient)
      .eq("email_type", emailType)
      .eq("related_id", relatedId)
      .eq("status", "sent")
      .limit(1);

    if (error) {
      console.error("[shouldSendEmail] query error:", error);
      return true; // fail open — send if unsure
    }

    // Already sent successfully — don't send again
    if (data?.length) {
      console.log("[shouldSendEmail] already sent:", { emailType, relatedId });
      return false;
    }

    // Never sent, or only failed attempts — safe to send
    return true;
  } catch (err) {
    console.error("[shouldSendEmail] error:", err);
    return true; // fail open
  }
}

export async function logEmailSent({ recipient, subject, emailType, relatedId, error }) {
  try {
    const sb = emailLogClient();
    if (!sb) return;
    const status = error ? "failed" : "sent";

    const { error: logError } = await sb.from("email_logs").insert([
      {
        recipient,
        subject,
        email_type: emailType,
        related_id: relatedId,
        status,
        error_message: error?.message || null,
        sent_at: status === "sent" ? new Date().toISOString() : null,
      },
    ]);

    if (logError) {
      console.error("[logEmailSent] insert error:", logError);
    }
  } catch (err) {
    console.error("[logEmailSent] error:", err);
  }
}

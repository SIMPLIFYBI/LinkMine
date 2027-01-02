export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import { getSupabaseServiceRoleKey } from "@/lib/supabaseEnv";
import { getJobAvailability } from "@/lib/jobAvailability.mjs";

// Contact details for one job, for signed-in users only. The public job page never includes
// them, because that page is cached and shared by every visitor.
const noStore = { "Cache-Control": "private, no-store" };

export async function GET(_req, { params }) {
  const { id } = await params;
  const authClient = await supabaseServerClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth?.user) {
    return NextResponse.json({ ok: false, error: "Log in to view contact details" }, { status: 401, headers: noStore });
  }

  // The job page is reachable by direct link, so read with the service role once the user is
  // verified. Fall back to the user's own access if the key is not configured.
  const sb = getSupabaseServiceRoleKey() ? supabaseAdminClient() : authClient;
  const { data: job, error } = await sb
    .from("jobs")
    .select("id, status, close_date, description, contact_name, contact_email")
    .eq("id", id)
    .in("status", ["open", "closed", "paused"])
    .maybeSingle();

  if (error) {
    console.error("[jobs/contact] lookup failed:", error.message);
    return NextResponse.json({ ok: false, error: "Unable to load contact details" }, { status: 500, headers: noStore });
  }
  if (!job) return NextResponse.json({ ok: false, error: "Job not found" }, { status: 404, headers: noStore });

  const availability = getJobAvailability(job);
  if (availability !== "open") {
    return NextResponse.json({ ok: true, availability }, { headers: noStore });
  }

  return NextResponse.json(
    {
      ok: true,
      availability,
      contactName: job.contact_name || null,
      contactEmail: job.contact_email || null,
      description: job.description || "",
    },
    { headers: noStore }
  );
}

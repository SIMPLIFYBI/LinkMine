import "server-only";
import { supabaseAdminClient } from "@/lib/supabaseAdminClient";
import { getSupabaseServiceRoleKey } from "@/lib/supabaseEnv";
import { isOriginalExample } from "@/lib/talentSamples.mjs";

// Only call with IDs returned by the public view. Never send admin records to the client.
export async function getExampleIds(publicIds) {
  const examples = new Set(publicIds.filter(isOriginalExample));
  const otherIds = publicIds.filter((id) => !examples.has(id));
  if (otherIds.length && getSupabaseServiceRoleKey()) {
    const { data, error } = await supabaseAdminClient()
      .from("talent_hub_profiles")
      .select("worker_id")
      .in("worker_id", otherIds)
      .eq("is_test_profile", true);
    if (error) throw error;
    for (const row of data) examples.add(row.worker_id);
  }
  return examples;
}

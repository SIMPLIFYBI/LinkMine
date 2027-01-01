import { notFound, redirect } from "next/navigation";
import { getResourceAuthContext } from "@/lib/resourceHubServer";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { assignments, suggestedCategory } from "@/lib/vaultCategoryAssignments.mjs";
import CategoryReview from "./CategoryReview.client";

export const metadata = { title: "Review Vault categories", robots: { index: false } };

export default async function VaultCategoryReview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const sb = await supabaseServerClient();
  const { userId, isAdmin } = await getResourceAuthContext(sb);
  if (!userId) redirect("/login?redirect=%2Fadmin%2Fvault-categories");
  if (!isAdmin) notFound();

  const [resources, categories] = await Promise.all([
    sb.from("resources").select("id, slug, title, category_id, status, updated_at")
      .eq("status", "approved").in("id", assignments.map(item => item.id)).order("title"),
    sb.from("resource_categories").select("id,slug").eq("is_active", true),
  ]);
  if (resources.error || categories.error) throw new Error("Unable to verify the current Vault categories.");
  const rows = resources.data.flatMap(row => {
    const item = assignments.find(item => item.id === row.id && item.slug === row.slug);
    if (!item || !categories.data.some(c => c.id === item.category.id && c.slug === item.category.slug)) return [];
    return [{ ...row, eligible: !!suggestedCategory(row), category: item.category }];
  });
  return <CategoryReview rows={rows} />;
}

import { Suspense } from "react";
import ResourcesTablePageClient from "./ResourcesTablePage.client.jsx";
import { siteUrl } from "@/lib/siteUrl";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: "All Vault Resources",
  description: "View vault resources in a sortable, filterable table with fast pagination.",
  alternates: { canonical: siteUrl("/vault/resources") },
};

export default async function MarketplaceResourcesPage({ searchParams }) {
  const params = await searchParams;
  const query = typeof params?.q === "string" ? params.q.trim().slice(0, 100) : "";
  const categoryId = typeof params?.categoryId === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(params.categoryId)
    ? params.categoryId : "";
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="animate-pulse rounded-[28px] border border-white/10 bg-white/[0.04] p-8 text-sm text-slate-300 ring-1 ring-white/10">
            Loading resource index...
          </div>
        </main>
      }
    >
      <ResourcesTablePageClient key={query + ":" + categoryId} initialSearch={query} initialCategory={categoryId} />
    </Suspense>
  );
}

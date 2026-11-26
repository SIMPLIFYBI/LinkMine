import ConsultantReviewClient from "./ConsultantReviewClient";
import Tabs from "./Tabs";
import InProgressClient from "./InProgressClient";
import LandingPagesList from "./LandingPagesList";
import DeveloperToolsClient from "./DeveloperToolsClient";
import { supabaseServerClient } from "@/lib/supabaseServerClient";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ConsultantReviewPage({ searchParams }) {
  const sb = await supabaseServerClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth?.user || null;

  if (!user) {
    return <div className="p-6 text-slate-100">Please sign in.</div>;
  }

  const [{ data: adminRow }, email] = await Promise.all([
    sb.from("app_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    Promise.resolve(user.email?.toLowerCase() || ""),
  ]);

  const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  const isAdmin = Boolean(adminRow) || (email && adminEmails.includes(email));

  if (!isAdmin) {
    return <div className="p-6 text-red-300">You do not have access to this page.</div>;
  }

  const sp = (await searchParams) || {};
  const tab = typeof sp.tab === "string" ? sp.tab.toLowerCase() : "consultants";
  if (tab === "review" || tab === "in-progress") {
    redirect(`/consultants/review?tab=consultants${tab === "review" ? "&status=pending" : ""}`);
  }
  const active = ["consultants", "jobs", "events", "landing-pages", "dev-tools"].includes(tab)
    ? tab
    : "consultants";

  return (
    <div className="space-y-6">
      <Tabs active={active} />
      {(active === "jobs" || active === "events") && (
        <ConsultantReviewClient key={active} kind={active} />
      )}
      {active === "consultants" && (
        <div className="space-y-6">
          <InProgressClient key={sp.status === "pending" ? "pending" : "all"} initialStatus={sp.status === "pending" ? "pending" : "all"} />
        </div>
      )}
      {active === "landing-pages" && (
        <div className="space-y-6">
          <LandingPagesList />
        </div>
      )}
      {active === "dev-tools" && (
        <div className="space-y-6">
          <DeveloperToolsClient />
        </div>
      )}
    </div>
  );
}

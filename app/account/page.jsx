import AccountPageClient from "./AccountPage.client.jsx";
import MyActivityPage from "@/app/activity/page";

export const dynamic = "force-dynamic";

const ALLOWED_TABS = new Set(["account", "profiles", "notifications"]);

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const tab = typeof params?.tab === "string" ? params.tab.toLowerCase() : "account";
  const activityTab = params?.activityTab;

  if (tab === "activity") {
    return <MyActivityPage searchParams={{ tab: activityTab }} embedded />;
  }

  const initialTab = ALLOWED_TABS.has(tab) ? tab : "account";
  return <AccountPageClient initialTab={initialTab} />;
}

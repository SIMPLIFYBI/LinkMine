import { BookOpen, Box, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined, ContactRound, House, UsersRound } from "lucide-react";

const home = { label: "Home", href: "/", icon: House };
const vault = { label: "Vault", href: "/vault", icon: Box, aliases: ["/marketplace"] };
const consultants = { label: "Consultants", href: "/consultants", icon: UsersRound };
const jobs = { label: "Jobs", href: "/jobs", icon: BriefcaseBusiness };
const talent = {
  label: "Talent Hub", href: "/talenthub", icon: ContactRound,
  description: "Find candidates or share your skills under an alias",
};
const events = {
  label: "Events", href: "/whats-on", icon: CalendarDays, aliases: ["/training"],
  longLabel: "Events & training", description: "Browse conferences, courses and workshops",
};
const intelligence = {
  label: "Intelligence", href: "/intelligence", icon: ChartNoAxesCombined, aliases: ["/reports"],
  description: "Explore data, maps and industry reports",
};
const about = {
  label: "About YouMine", href: "/about", icon: BookOpen,
  description: "How the resources community connects",
};

export const mainTabs = [vault, consultants, jobs, talent, events, intelligence];
export const mobileTabs = [home, vault, jobs, consultants];
export const moreTabs = [talent, events, intelligence, about];
export const careerTabs = [{ ...jobs, label: "Jobs board" }, talent];

export function isCurrentSection(pathname, tab) {
  return [tab.href, ...(tab.aliases ?? [])].some((path) =>
    pathname === path || (path !== "/" && pathname?.startsWith(path + "/"))
  );
}

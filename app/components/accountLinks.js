import { Bell, BookUser, CalendarDays, Box, BriefcaseBusiness, Building2, MessagesSquare, Settings2, Star, History } from "lucide-react";

export const shortcuts = [
  { label: "My Vault", href: "/vault/account", icon: Box },
  { label: "My bookings", href: "/whats-on?view=bookings", icon: CalendarDays },
  { label: "My jobs", href: "/account?tab=activity&activityTab=jobs", icon: BriefcaseBusiness },
  { label: "My Talent Hub profile", href: "/talenthub?tab=my-profile", icon: BookUser },
  { label: "Consultancy profile", href: "/account?tab=profiles", icon: Building2 },
  { label: "Saved consultants", href: "/account?tab=activity&activityTab=favourites", icon: Star },
  { label: "Talent connections", href: "/talenthub?tab=connections", icon: MessagesSquare },
];

export const preferences = [
  { label: "Activity", href: "/account?tab=activity", icon: History },
  { label: "Notifications", href: "/account?tab=notifications", icon: Bell },
  { label: "Account settings", href: "/account", icon: Settings2 },
];

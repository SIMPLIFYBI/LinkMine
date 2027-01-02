import Link from "next/link";

const tabs = [
  { key: "account", label: "Account", href: "/account" },
  { key: "profiles", label: "Profiles", href: "/account?tab=profiles" },
  { key: "activity", label: "Activity", href: "/account?tab=activity" },
  { key: "notifications", label: "Notifications", href: "/account?tab=notifications" },
];

export default function AccountTabs({ active }) {
  return (
    <nav
      aria-label="Account"
      className="grid w-full min-w-0 grid-cols-2 rounded-2xl border border-white/10 bg-white/[0.04] p-1 text-sm font-semibold min-[520px]:grid-cols-4 min-[520px]:rounded-full sm:w-auto"
    >
      {tabs.map(({ key, label, href }) => (
        <Link
          key={key}
          prefetch={false}
          href={href}
          aria-current={key === active ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-full px-2 transition-colors sm:px-4 ${
            key === active ? "bg-cyan-300 text-slate-950" : "text-slate-300 hover:bg-white/5 hover:text-white"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

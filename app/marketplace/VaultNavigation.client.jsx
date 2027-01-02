"use client";

import Link from "next/link";
import { useState } from "react";
import { Box, Files, UsersRound, CirclePlus, MessagesSquare, Library, ShieldCheck, Menu } from "lucide-react";
import NavigationDialog from "@/app/components/NavigationDialog";
import VaultLogo from "@/app/components/VaultLogo";

const destinations = [
  { key: "discover", label: "Vault", href: "/vault", icon: Box },
  { key: "all-resources", label: "All resources", href: "/vault/resources", icon: Files },
  { key: "creators", label: "Creators", href: "/vault/creators", icon: UsersRound },
  { key: "submit", label: "Create", href: "/vault/submit", icon: CirclePlus, requiresAuth: true },
  { key: "requests", label: "Requests", href: "/vault/requests", icon: MessagesSquare, requiresAuth: true },
  { key: "account", label: "My Vault", href: "/vault/account", icon: Library, requiresAuth: true },
  { key: "admin", label: "Admin", href: "/vault/admin", icon: ShieldCheck, admin: true },
];

function VaultLinks({ activeKey, signedIn, isAdmin, onRequireAuth, onClose }) {
  const mobile = Boolean(onClose);
  return (
    <nav aria-label="Vault navigation" className={mobile ? "grid gap-1 py-2" : "flex min-h-full flex-col gap-1"}>
      {destinations.map((tab) => {
        if (tab.admin && !(signedIn && isAdmin)) return null;
        const protectedLink = tab.requiresAuth && !signedIn;
        if (protectedLink && !onRequireAuth) return null;
        const active = tab.key === activeKey;
        const Icon = tab.icon;
        const className = [
          "flex items-center rounded-xl font-medium transition-colors",
          mobile
            ? "min-h-12 gap-3 px-4 text-sm"
            : "min-h-16 flex-col justify-center gap-1 px-1 py-2 text-center text-[11px] leading-tight",
          !mobile && tab.key === "account" ? "mt-auto" : "",
          active ? "bg-sky-300/15 text-sky-200" : "text-slate-300 hover:bg-white/10 hover:text-white",
        ].join(" ");
        const label = <><Icon size={20} aria-hidden="true" />{tab.label}</>;
        if (protectedLink) {
          return (
            <button key={tab.key} type="button" className={className} onClick={() => {
              onClose?.();
              onRequireAuth(tab);
            }}>
              {label}
            </button>
          );
        }
        return (
          <Link key={tab.key} className={className} href={tab.href} prefetch={false}
            onClick={onClose} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function VaultSidebar(props) {
  return (
    <aside className="hidden w-20 flex-none self-stretch border-r border-white/10 bg-slate-900/95 lg:block">
      <div className="sticky top-[var(--site-header-height)] h-[calc(100dvh-var(--site-header-height))] overflow-y-auto px-1.5 py-3">
        <VaultLinks {...props} />
      </div>
    </aside>
  );
}

export function VaultMobileNav({ compact = false, ...props }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={compact ? "lg:hidden" : "flex items-center gap-3 py-3 lg:hidden"}>
      <button type="button" aria-label="Open Vault navigation" aria-haspopup="dialog"
        aria-expanded={open} aria-controls={open ? "vault-navigation" : undefined}
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-100">
        <Menu size={20} aria-hidden="true" />
      </button>
      {!compact && <VaultLogo neutralFill="#FFFFFF" className="w-40" />}
      {open && (
        <NavigationDialog id="vault-navigation" title="The Vault" sheet onDismiss={() => setOpen(false)}>
          <VaultLinks {...props} onClose={() => setOpen(false)} />
        </NavigationDialog>
      )}
    </div>
  );
}

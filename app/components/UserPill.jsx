"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, BookUser, Box, BriefcaseBusiness, Building2, ChevronDown, LogOut, MessagesSquare, Settings2, Star, History } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { useAuth } from "./AuthProvider";
import NavigationDialog from "./NavigationDialog";
import styles from "./SiteNavigation.module.css";

const shortcuts = [
  { label: "My Vault", href: "/vault/account", icon: Box },
  { label: "My jobs", href: "/account?tab=activity&activityTab=jobs", icon: BriefcaseBusiness },
  { label: "My Talent Hub profile", href: "/talenthub?tab=my-profile", icon: BookUser },
  { label: "Consultancy profile", href: "/account?tab=profiles", icon: Building2 },
  { label: "Saved consultants", href: "/account?tab=activity&activityTab=favourites", icon: Star },
  { label: "Talent connections", href: "/talenthub?tab=connections", icon: MessagesSquare },
];

const preferences = [
  { label: "Activity", href: "/account?tab=activity", icon: History },
  { label: "Notifications", href: "/account?tab=notifications", icon: Bell },
  { label: "Account settings", href: "/account", icon: Settings2 },
];

export default function UserPill() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setBusy(true);
    setError(false);
    try {
      const result = await supabaseBrowser().auth.signOut();
      if (result.error) throw result.error;
      window.location.replace("/login");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  if (loading && !user) return <span className={styles.accountSpace} aria-hidden="true" />;
  if (!user) {
    return (
      <>
        <Link href="/login" className={styles.logIn} prefetch={false}>Log in</Link>
        <Link href="/signup" className={styles.join} prefetch={false}>Join free</Link>
      </>
    );
  }

  const initial = (user.user_metadata?.full_name?.trim?.() || user.email || "Y")[0].toUpperCase();
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" aria-label="My account" className={styles.userButton}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? "account-menu" : undefined}
        onClick={() => { setError(false); setOpen(true); }}>
        <span aria-hidden="true">{initial}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <NavigationDialog id="account-menu" title="My account" onDismiss={close}>
          {[shortcuts, preferences].map((group) => (
            <nav key={group[0].href} className={styles.shortcuts}
              aria-label={group === shortcuts ? "My shortcuts" : "Manage account"}>
              {group.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} prefetch={false} onClick={close}>
                  <Icon size={18} aria-hidden="true" />{label}
                </Link>
              ))}
            </nav>
          ))}
          <button type="button" className={styles.signOut} onClick={signOut} disabled={busy}>
            <LogOut size={18} aria-hidden="true" />{busy ? "Signing out…" : "Sign out"}
          </button>
          {error && <p role="alert">Couldn’t sign out. Please try again.</p>}
        </NavigationDialog>
      )}
    </>
  );
}

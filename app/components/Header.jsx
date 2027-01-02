"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { isCurrentSection, mainTabs } from "./navTabs";
import UserPill from "./UserPill";
import Logo from "./Logo";
import styles from "./SiteNavigation.module.css";

export default function Header({ currentMarket }) {
  const pathname = usePathname();
  const vaultSearch = pathname === "/vault" || pathname === "/marketplace";

  return (
    <header className={styles.header}>
      <div className={styles.headerRow}>
        <Logo className={styles.brand} variant={currentMarket === "both" ? "split-both" : "default"} />
        <nav className={styles.desktop} aria-label="Main navigation">
          {mainTabs.map((tab) => (
            <Link key={tab.href} href={tab.href} prefetch={false}
              aria-current={isCurrentSection(pathname, tab) ? "page" : undefined}>
              {tab.label}
            </Link>
          ))}
        </nav>
        <div className={styles.utility}>
          {vaultSearch && (
            <button type="button" className={styles.vaultSearch} aria-label="Search the Vault"
              onClick={() => window.dispatchEvent(new CustomEvent("vault:search-toggle"))}>
              <Search size={19} aria-hidden="true" />
            </button>
          )}
          <UserPill key={pathname} />
        </div>
      </div>
    </header>
  );
}

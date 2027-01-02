"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Ellipsis } from "lucide-react";
import { isCurrentSection, mobileTabs, moreTabs } from "./navTabs";
import NavigationDialog from "./NavigationDialog";
import styles from "./SiteNavigation.module.css";

export default function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const activeMore = moreTabs.some((tab) => isCurrentSection(pathname, tab));
  const close = () => setOpen(false);

  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <div className={styles.mobileSpace}>
      <nav aria-label="Mobile navigation" className={styles.bottom}>
        <div className={styles.dock}>
          {mobileTabs.map((tab) => (
            <Link key={tab.href} href={tab.href} prefetch={false}
              aria-current={isCurrentSection(pathname, tab) ? "page" : undefined}>
              <tab.icon size={21} aria-hidden="true" />
              {tab.label}
            </Link>
          ))}
          <button type="button" aria-expanded={open} aria-haspopup="dialog" aria-current={activeMore ? "true" : undefined}
            aria-controls={open ? "more-destinations" : undefined} onClick={() => setOpen(true)}>
            <Ellipsis size={22} aria-hidden="true" />
            More
          </button>
        </div>
      </nav>
      {open && (
        <NavigationDialog sheet id="more-destinations" title="Explore YouMine" onDismiss={close}>
          <nav className={styles.moreLinks} aria-label="More destinations">
            {moreTabs.map((tab) => (
              <Link key={tab.href} href={tab.href} prefetch={false} onClick={close}
                aria-current={isCurrentSection(pathname, tab) ? "page" : undefined}>
                <span className={styles.destinationIcon}><tab.icon size={21} aria-hidden="true" /></span>
                <span>
                  <strong>{tab.longLabel || tab.label}</strong>
                  <small>{tab.description}</small>
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </NavigationDialog>
      )}
    </div>
  );
}

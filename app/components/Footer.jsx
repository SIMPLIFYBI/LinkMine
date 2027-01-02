import Link from "next/link";
import Logo from "./Logo";
import { mainTabs } from "./navTabs";
import styles from "./SiteNavigation.module.css";

export default function Footer({ currentMarket }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerGrid}>
        <div>
          <Logo variant={currentMarket === "both" ? "split-both" : "default"} />
          <p>Connecting people, tools and opportunities across mining and oil &amp; gas.</p>
        </div>
        <nav aria-label="Explore">
          <h2>Explore</h2>
          {mainTabs.map(({ href, label, longLabel }) => (
            <Link key={href} href={href} prefetch={false}>{longLabel || label}</Link>
          ))}
        </nav>
        <nav aria-label="YouMine">
          <h2>YouMine</h2>
          <Link href="/about">About YouMine</Link>
          <Link href="/landing" prefetch={false}>Regions &amp; specialties</Link>
          <Link href="/signup" prefetch={false}>Create account</Link>
          <a href="mailto:info@youmine.com.au">Contact us</a>
        </nav>
      </div>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} YouMine</span>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}

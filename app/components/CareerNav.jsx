import Link from "next/link";
import { careerTabs } from "./navTabs";
import styles from "./SiteNavigation.module.css";

export default function CareerNav({ current, children }) {
  return (
    <div className={styles.careers}>
      <nav aria-label="Jobs and talent">
        {careerTabs.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} prefetch={false} aria-current={href === current ? "page" : undefined}>
            <Icon size={17} aria-hidden="true" />{label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}

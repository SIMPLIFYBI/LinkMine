"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import styles from "./SiteNavigation.module.css";

// Keep keyboard focus inside the open menu, above sticky page controls.
export default function NavigationDialog({ id, title, onDismiss, children, sheet = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!sheet) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onResize = () => { if (desktop.matches) onDismiss(); };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, [sheet, onDismiss]);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      dialog.close();
      root.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog id={id} ref={ref} className={styles.dialog} data-sheet={sheet}
      aria-labelledby={id + "-title"}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
      <div className={styles.menu}>
        <div className={styles.menuHead}>
          <h2 id={id + "-title"}>{title}</h2>
          <button type="button" aria-label="Close menu" onClick={onDismiss}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import styles from "./talent.module.css";

export default function TalentDialog({ title, onClose, children, compact = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    const previous = document.documentElement.style.overflow;
    element.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      element.close();
      document.documentElement.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      data-compact={compact}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className={styles.dialogTop}>
        <span>{title}</span>
        <button type="button" aria-label="Close" className={styles.iconButton} onClick={onClose}>
          <X aria-hidden="true" size={20} />
        </button>
      </div>
      <div className={styles.dialogBody}>{children}</div>
    </dialog>
  );
}

"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import styles from "./talent.module.css";

export default function WorkerFavouriteButton({ worker, saved, onChange }) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    if (loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("/api/workers/" + worker.id + "/favourite", {
        method: saved ? "DELETE" : "POST",
      });
      if (!response.ok) throw new Error();
      onChange(worker.id, !saved);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        className={styles.iconButton}
        aria-pressed={saved}
        aria-label={"Favourite " + worker.displayName}
        title={saved ? "Remove favourite" : "Save to favourites"}
      >
        <Star size={19} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      {failed && <span role="alert">Couldn’t update favourites. Try again.</span>}
    </>
  );
}

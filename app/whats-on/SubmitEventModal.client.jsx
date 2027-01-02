"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, FileUp, GraduationCap } from "lucide-react";
import s from "./whatsOn.module.css";

export default function Create({ profile, choose, upload }) {
  const [id, setId] = useState(profile.providers[0]?.id || "");
  const provider = profile.providers.find(p => p.id === id);
  return (
    <>
      <p className={s.muted}>Hosting and managing bookings is free. You set any course fees and handle payments separately.</p>
      {profile.canSubmit ? (
        <button className={s.choiceCard} onClick={() => choose("event")} data-kind="event">
          <CalendarDays /><span><strong>List an event</strong>Submit a conference, meetup or webinar for review.</span><ArrowRight size={18} />
        </button>
      ) : (
        <Link className={s.choiceCard} href={profile.providers.length ? "/account?tab=profiles" : "/consultants/new?profileType=creator"} data-kind="event">
          <CalendarDays /><span><strong>List an event</strong>To submit an event, set up an approved consultant or creator profile.</span><ArrowRight size={18} />
        </Link>
      )}
      {profile.providers.length > 1 && <label className={s.field}>Training provider
        <select value={id} onChange={e => setId(e.target.value)}>{profile.providers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </label>}
      {provider ? (
        <button className={s.choiceCard} onClick={() => choose("training", provider)} data-kind="training">
          <GraduationCap /><span><strong>Schedule training</strong>Create a course and its first session for {provider.name}.</span><ArrowRight size={18} />
        </button>
      ) : (
        <Link className={s.choiceCard} href="/consultants/new" data-kind="training">
          <GraduationCap /><span><strong>Schedule training</strong>Create a provider profile to start offering courses.</span><ArrowRight size={18} />
        </Link>
      )}
      {profile.isAdmin && <button className={s.secondary} onClick={upload}><FileUp size={16} />Import events from CSV</button>}
    </>
  );
}

"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, List, Search, SlidersHorizontal, X } from "lucide-react";
import { calendarWeeks, dayKey, deliveryLabels, filterListings, firstDay, isOnDay, longDay, monthStart, monthTitle, timeOf } from "@/lib/whatsOn.mjs";
import { Dialog, ErrorNotice, ListingRow } from "./CalendarUI";
import s from "./whatsOn.module.css";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const categories = [["", "All"], ["event", "Events"], ["training", "Training"]];
const regions = { AU: "Australia", INTL: "International" };
const empty = { type: "", delivery: "", region: "", search: "" };

function Picker({ value, onChange, label, options }) {
  return (
    <label className={s.picker} data-active={!!value}>
      {options[value] || label}<ChevronDown size={15} />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{label}</option>
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

function Filters({ filters, setFilters, open, setOpen }) {
  const count = Number(!!filters.delivery) + Number(!!filters.region) + Number(!!filters.search);
  const change = (key, value) => setFilters({ ...filters, [key]: value });
  return (
    <div className={s.filters}>
      <div className={s.types} role="group" aria-label="Listing type">
        {categories.map(([key, name]) => (
          <button key={key} type="button" data-kind={key} aria-pressed={filters.type === key} onClick={() => change("type", key)}>
            {key && <i className={s.dot} />}{name}
          </button>
        ))}
      </div>
      <button className={s.filterToggle} type="button" aria-label={count ? "Filters (" + count + " active)" : "Filters"} aria-controls="calendar-search" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={17} />{count || "Filters"}
      </button>
      <div className={s.filterExtras} id="calendar-search" data-open={open}>
        <div className={s.search}>
          <Search size={17} />
          <input type="search" aria-label="Search this month" placeholder="Search this month" maxLength={120} value={filters.search}
            onChange={e => change("search", e.target.value)} />
        </div>
        <Picker label="All locations" options={regions} value={filters.region} onChange={value => change("region", value)} />
        <Picker label="All formats" options={deliveryLabels} value={filters.delivery} onChange={value => change("delivery", value)} />
        {count > 0 && <button className={s.textButton} type="button" onClick={() => setFilters(empty)}><X size={15} />Clear</button>}
      </div>
    </div>
  );
}

function MonthGrid({ weeks, month, today, selected, select, openItem, loading }) {
  return (
    <div className={s.grid} aria-label={monthTitle(month)} role="group" aria-busy={loading}>
      <div className={s.weekHeader}>
        {weekdays.map(day => <span key={day}><abbr title={day}>{day.slice(0, 3)}</abbr></span>)}
      </div>
      {weeks.map(({ cells, segments }) => (
        <div key={cells[0].key} className={s.week}>
          {cells.map(({ date, key, items, more }, i) => {
            const events = items.filter(item => item.type === "event").length;
            const training = items.length - events;
            return (
              <button type="button" key={key} style={{ gridColumn: i + 1 }} className={s.cell}
                data-outside={date.getMonth() !== month.getMonth()} data-selected={selected === key}
                aria-current={key === today ? "date" : undefined}
                aria-label={longDay(date) + ", " + events + " events, " + training + " training sessions"}
                onClick={() => select(key)}>
                <span>{date.getDate()}</span>
                {items.length > 0 && (
                  <span className={s.markers} aria-hidden="true">
                    {events > 0 && <i className={s.dot} data-kind="event" />}
                    {training > 0 && <i className={s.dot} data-kind="training" />}
                    {items.length > 1 && items.length}
                  </span>
                )}
                {more > 0 && <span className={s.more}>+{more} more</span>}
              </button>
            );
          })}
          {segments.map(({ item, left, right, row, before, after }) => (
            <button type="button" key={item.id} title={item.title} onClick={() => openItem(item)}
              aria-label={(item.type === "training" ? "Training" : "Event") + " · " + item.title + " · " + longDay(new Date(item.starts_at)) + " " + timeOf(item.starts_at)}
              data-kind={item.type} data-before={before} data-after={after} data-single={left === right} className={s.span}
              style={{ gridColumn: (left + 1) + " / " + (right + 2), gridRow: row + 2 }}>
              <span>{!before && <time>{timeOf(item.starts_at)} </time>}{item.title}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Rows({ items, openItem }) {
  return <div className={s.rows}>{items.map(item => <ListingRow key={item.id} item={item} onOpen={openItem} />)}</div>;
}

export default function Calendar({ range, month, setMonth, today, zone, feed, openItem, create, state, update }) {
  const [expanded, setExpanded] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const mobileList = useRef(null);
  const { filters, mode, selected } = state;
  const { loading, data, error, retry } = feed;
  const filtered = useMemo(() => filterListings(data?.items || [], filters), [data, filters]);
  const weeks = useMemo(() => calendarWeeks(range.days, filtered), [range, filtered]);
  const monthItems = filtered.filter(item => new Date(item.starts_at) < monthStart(month, 1) && new Date(item.ends_at) > month);
  const monthKey = dayKey(month).slice(0, 7);
  const anchor = today.startsWith(monthKey) ? today : dayKey(month);
  const nearest = monthItems.find(item => firstDay(item) > anchor);
  const hasSelection = selected && selected >= dayKey(range.from) && selected < dayKey(range.to);
  const focused = hasSelection ? selected : (nearest && !monthItems.some(item => isOnDay(item, anchor)) ? firstDay(nearest) : anchor);
  const dayItems = filtered.filter(item => isOnDay(item, focused));
  const date = range.days.find(d => dayKey(d) === focused) || month;
  const next = monthItems.find(item => firstDay(item) > focused);
  const active = Object.values(filters).some(Boolean);
  const emptyMonth = zone && !loading && !error && monthItems.length === 0;
  function choose(key) {
    update({ selected: key });
    if (window.matchMedia("(min-width: 48rem)").matches) setShowDate(true);
    else requestAnimationFrame(() => {
      const list = mobileList.current;
      if (!list) return;
      const top = list.getBoundingClientRect().top;
      const delta = top + Math.min(list.offsetHeight, 190) + 80 - window.innerHeight;
      if (delta > 0) window.scrollBy({ top: delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
  }
  function move(nextMonth) {
    setShowDate(false);
    setMonth(nextMonth);
    update({ selected: "" });
  }
  const dayList = dayItems.length ? <Rows items={dayItems} openItem={item => { setShowDate(false); openItem(item); }} /> : (
    <div className={s.noDay}>
      <p>{active ? "No matches on this day." : "Nothing scheduled for this day."}</p>
      {next ? <button className={s.textButton} onClick={() => update({ selected: firstDay(next) })}>
        Next date · {new Date(next.starts_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}<ArrowRight size={16} />
      </button> : <button className={s.textButton} onClick={() => { setShowDate(false); create(date); }}>Create a listing <ArrowRight size={16} /></button>}
    </div>
  );
  return (
    <section aria-label="Events and training calendar" className={s.calendar}>
      <div className={s.toolbar}>
        <div className={s.period}>
          <button className={s.icon} aria-label="Previous month" onClick={() => move(monthStart(month, -1))}><ChevronLeft size={20} /></button>
          <h2 aria-live="polite">
            <span>{monthTitle(month)}</span>
            <abbr title={monthTitle(month)}>{month.toLocaleDateString("en-AU", { month: "short", year: "numeric" })}</abbr>
          </h2>
          <button className={s.icon} aria-label="Next month" onClick={() => move(monthStart(month, 1))}><ChevronRight size={20} /></button>
        </div>
        <button className={s.today} onClick={() => { move(monthStart(new Date())); update({ selected: today }); }}>Today</button>
        <span className={s.zone}>{zone}</span>
        <div className={s.switcher} role="group" aria-label="Calendar view">
          <button aria-label="Month" title="Month" aria-pressed={mode === "month"} onClick={() => update({ mode: "month" })}><CalendarDays size={17} /><span>Month</span></button>
          <button aria-label="Agenda" title="Agenda" aria-pressed={mode === "agenda"} onClick={() => update({ mode: "agenda" })}><List size={18} /><span>Agenda</span></button>
        </div>
      </div>
      <Filters filters={filters} setFilters={value => update({ filters: value })} open={expanded} setOpen={setExpanded} />
      <div className={s.summary}>
        <span role="status">{loading ? "Updating calendar…" : error ? "Calendar unavailable" :
          monthItems.length + (monthItems.length === 1 ? " listing" : " listings") + " in " + month.toLocaleDateString("en-AU", { month: "long" })}</span>
        <span>{zone}</span>
      </div>
      <ErrorNotice message={error} retry={retry} />
      {emptyMonth && (
        <div className={s.blank}>
          <h3>{active ? "No matching listings this month" : "Nothing scheduled this month"}</h3>
          <button className={s.textButton} onClick={() => active ? update({ filters: empty }) : move(monthStart(month, 1))}>
            {active ? "Clear filters" : "Next month"}<ArrowRight size={16} />
          </button>
        </div>
      )}
      {mode === "month" ? (
        <>
          <MonthGrid {...{ weeks, month, today, loading, openItem }} selected={focused} select={choose} />
          {!loading && !error && (!emptyMonth || dayItems.length > 0) && (
            <section ref={mobileList} className={s.selectedDay} aria-live="polite">
              <h3>{longDay(date)}</h3>{dayList}
              {!dayItems.length && next && <ListingRow item={next} onOpen={openItem} />}
            </section>
          )}
          {showDate && <Dialog title={longDay(date)} onClose={() => setShowDate(false)}>
            {dayList}
            {dayItems.length > 0 && <button className={s.secondary} onClick={() => { setShowDate(false); create(date); }}>Create on this day</button>}
          </Dialog>}
        </>
      ) : (
        <div className={s.agenda} aria-busy={loading}>
          {loading && !data && <p className={s.muted}>Loading listings…</p>}
          <Rows items={monthItems} openItem={openItem} />
        </div>
      )}
    </section>
  );
}

export const defaultFilters = empty;

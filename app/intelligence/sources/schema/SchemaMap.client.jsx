"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./schema.module.css";

const LEFT = 16;
const GROUP_WIDTH = 260;
const CARD_WIDTH = 236;
const CARD_HEIGHT = 44;
const ROW_HEIGHT = 56;
const TOP = 48;
const DEFAULT_ZOOM = 85;
const MIN_ZOOM = 10;
const MAX_ZOOM = 250;
const ZOOM_STEP = 15;
const idOf = ({ schema, name }) => `${schema}.${name}`;
const kindLabel = (kind) => kind.replaceAll("_", " ");

const SOURCE_LINKS = [
  { label: "MINEDEX commodity mapping", id: "prov.minedex_commodity_map" },
  { label: "USGS reserves and production", id: "published.reserves_to_production" },
  { label: "BGS mineral statistics", id: "staging.bgs_mineral_statistic" },
  { label: "EIA series registry", id: "prov.eia_series" },
];

const rowCount = new Intl.NumberFormat("en");

function publicLink(value) {
  if (!/^https?:\/\//i.test(value || "")) return null;
  try {
    const url = new URL(value);
    return url.username || url.password || url.search || url.hash ? null : url.href;
  } catch {
    return null;
  }
}

function TableProvenance({ summary, checkedOn, inputs, tracksSources, onSelect }) {
  return (
    <section aria-label="Data provenance">
      <h3>Data provenance</h3>
      {summary ? (
        <>
          <p>{rowCount.format(summary.row_count)} {summary.row_count === 1 ? "row" : "rows"} at the last check{checkedOn ? ` (${checkedOn})` : ""}.</p>
          {summary.row_count === 0 && <p>No imported data to attribute.</p>}
          {summary.unattributed_count > 0 && (
            <p>{rowCount.format(summary.unattributed_count)} rows have no recorded publisher.</p>
          )}
          {summary.sources.length > 0 && (
            <ul className={styles.relationships}>
              {summary.sources.map((source) => (
                <li key={JSON.stringify([source.code, source.dataset])}>
                  <strong>{source.name || source.code}</strong>
                  {source.publisher && <span>{source.publisher}</span>}
                  <small>{[source.dataset, `${rowCount.format(source.row_count)} rows`, source.licence].filter(Boolean).join(" · ")}</small>
                  {publicLink(source.publisher_url) && <a href={publicLink(source.publisher_url)}>Publisher website</a>}
                  {publicLink(source.licence_url) && <a href={publicLink(source.licence_url)}>Licence details</a>}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : inputs.length ? (
        <>
          <p>This view reads from the following tables and views.</p>
          <ul className={styles.relationships}>
            {inputs.map((input) => <li key={input}><button type="button" onClick={() => onSelect(input)}>{input}</button></li>)}
          </ul>
        </>
      ) : (
        <p>{tracksSources ? "Publisher coverage is available in the database and has yet to be added here." : "This table has no direct link to a source record in the schema inventory."}</p>
      )}
    </section>
  );
}

function buildGraph({ relations, foreign_keys, view_dependencies }) {
  const groups = new Map();
  for (const relation of relations) {
    if (!groups.has(relation.schema)) groups.set(relation.schema, []);
    groups.get(relation.schema).push(relation);
  }
  const nodes = new Map();
  const headers = [...groups].map(([schema, rows], column) => {
    const x = LEFT + column * GROUP_WIDTH;
    rows.forEach((row, index) => nodes.set(idOf(row), { ...row, x, y: TOP + index * ROW_HEIGHT }));
    return { schema, x, size: rows.length };
  });
  const edges = [
    ...foreign_keys.map((key) => ({
      from: `${key.child_schema}.${key.child_table}`,
      to: `${key.parent_schema}.${key.parent_table}`,
      type: "foreignKey",
      label: key.constraint_name,
      detail: key.columns.map((column) => `${column.from} → ${column.to}`).join(", "),
    })),
    ...view_dependencies.map((dependency) => ({
      from: `${dependency.input_schema}.${dependency.input_name}`,
      to: `${dependency.view_schema}.${dependency.view_name}`,
      type: "dependency",
      label: "View dependency",
    })),
  ];
  return {
    headers, nodes, edges,
    width: LEFT + headers.length * GROUP_WIDTH,
    height: TOP + Math.max(...headers.map(({ size }) => size)) * ROW_HEIGHT,
  };
}

function edgePath(from, to) {
  const y = from.y + CARD_HEIGHT / 2;
  const endY = to.y + CARD_HEIGHT / 2;
  if (from.x === to.x) {
    const x = from.x + CARD_WIDTH;
    const bend = x + 16;
    return `M ${x} ${y} C ${bend} ${y - 18} ${bend} ${endY + 18} ${x} ${endY}`;
  }
  const forward = from.x < to.x;
  const x = from.x + (forward ? CARD_WIDTH : 0);
  const endX = to.x + (forward ? 0 : CARD_WIDTH);
  const middle = (x + endX) / 2;
  return `M ${x} ${y} C ${middle} ${y} ${middle} ${endY} ${endX} ${endY}`;
}

export default function SchemaMap({ inventory, provenance }) {
  const graph = useMemo(() => buildGraph(inventory), [inventory]);
  const viewport = useRef(null);
  const zoomAnchor = useRef(null);
  const appliedZoom = useRef(DEFAULT_ZOOM);
  const [selected, setSelected] = useState("");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [schema, setSchema] = useState("");
  const [zoomPercent, setZoomPercent] = useState(DEFAULT_ZOOM);
  const zoom = zoomPercent / 100;
  const node = graph.nodes.get(selected);
  const selectionEdges = selected ? graph.edges.filter(({ from, to }) => from === selected || to === selected) : [];
  const neighbours = new Set(selectionEdges.flatMap(({ from, to }) => [from, to]));
  const query = search.trim().toLowerCase();
  const matches = [...graph.nodes].filter(([id, row]) =>
    (!schema || row.schema === schema) && (!query || id.toLowerCase().includes(query)));

  useEffect(() => {
    const region = viewport.current;
    const anchor = zoomAnchor.current;
    appliedZoom.current = zoomPercent;
    zoomAnchor.current = null;
    if (anchor && region) {
      region.scrollTo(anchor.x * zoom - anchor.pointerX, anchor.y * zoom - anchor.pointerY);
    }
  }, [zoom, zoomPercent]);

  useEffect(() => {
    const region = viewport.current;
    if (!node || !region) return;
    const scale = appliedZoom.current / 100;
    region.scrollTo(
      (node.x + CARD_WIDTH / 2) * scale - region.clientWidth / 2,
      (node.y + CARD_HEIGHT / 2) * scale - region.clientHeight / 2,
    );
  }, [node]);

  const changeZoom = useCallback((value, pointer) => {
    const region = viewport.current;
    if (!region) return;
    const current = zoomAnchor.current?.target ?? appliedZoom.current;
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(typeof value === "function" ? value(current) : value)));
    if (next === current) return;

    const scale = appliedZoom.current / 100;
    const pointerX = pointer?.x ?? region.clientWidth / 2;
    const pointerY = pointer?.y ?? region.clientHeight / 2;
    zoomAnchor.current = next === appliedZoom.current ? null : {
      target: next,
      x: (region.scrollLeft + pointerX) / scale,
      y: (region.scrollTop + pointerY) / scale,
      pointerX,
      pointerY,
    };
    setZoomPercent(next);
  }, []);

  useEffect(() => {
    const region = viewport.current;
    if (!region) return;
    let pinch = null;

    function updatePinch(event) {
      if (event.touches.length !== 2) {
        pinch = null;
        return;
      }

      const [first, second] = Array.from(event.touches);
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
      if (!distance) return;
      if (event.cancelable) event.preventDefault();
      if (!pinch) {
        pinch = { distance, zoom: zoomAnchor.current?.target ?? appliedZoom.current };
        return;
      }

      const rect = region.getBoundingClientRect();
      changeZoom(pinch.zoom * distance / pinch.distance, {
        x: (first.clientX + second.clientX) / 2 - rect.left,
        y: (first.clientY + second.clientY) / 2 - rect.top,
      });
    }

    function endPinch() {
      pinch = null;
    }

    function wheel(event) {
      if (!event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      const rect = region.getBoundingClientRect();
      changeZoom((value) => value - Math.sign(event.deltaY) * 5, {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    }
    region.addEventListener("wheel", wheel, { passive: false });
    region.addEventListener("touchstart", updatePinch, { passive: false });
    region.addEventListener("touchmove", updatePinch, { passive: false });
    region.addEventListener("touchend", endPinch);
    region.addEventListener("touchcancel", endPinch);
    return () => {
      region.removeEventListener("wheel", wheel);
      region.removeEventListener("touchstart", updatePinch);
      region.removeEventListener("touchmove", updatePinch);
      region.removeEventListener("touchend", endPinch);
      region.removeEventListener("touchcancel", endPinch);
    };
  }, [changeZoom]);

  function fitDiagram() {
    const region = viewport.current;
    const fit = Math.floor(100 * Math.min(region.clientWidth / graph.width, region.clientHeight / graph.height));
    region.scrollTo(0, 0);
    changeZoom(fit, { x: 0, y: 0 });
  }

  function zoomWithKeyboard(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!["+", "=", "-", "0"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "0") changeZoom(DEFAULT_ZOOM);
    else changeZoom((value) => value + (event.key === "-" ? -ZOOM_STEP : ZOOM_STEP));
  }

  function choose(id) {
    const target = graph.nodes.get(id);
    if (schema && target?.schema !== schema) setSchema("");
    setSelected(id);
  }

  return (
    <section aria-label="Database relationships">
      <p>Solid arrows show foreign keys (child to parent). Dashed arrows show view inputs (input to view). Loader steps are shown only where they appear in these database relationships.</p>
      <div className={styles.controls}>
        <label>Find a table <input className="yi-select" type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label>Schema <select className="yi-select" value={schema} onChange={(event) => {
          setSchema(event.target.value);
          if (event.target.value) setSelected(idOf(inventory.relations.find((row) => row.schema === event.target.value)));
        }}>
          <option value="">All schemas</option>
          {graph.headers.map(({ schema: name }) => <option key={name}>{name}</option>)}
        </select></label>
        <label>Jump to <select className="yi-select" value={matches.some(([id]) => id === selected) ? selected : ""} onChange={(event) => choose(event.target.value)}>
          <option value="">{matches.length ? `${matches.length} matching tables and views` : "No matching tables or views"}</option>
          {matches.map(([id]) => <option key={id}>{id}</option>)}
        </select></label>
      </div>
      <div className="yi-actions">
        {SOURCE_LINKS.map(({ label, id }) => <button className="yi-btn" type="button" key={id} onClick={() => choose(id)}>{label}</button>)}
      </div>
      <div className={styles.workspace} data-inspector-open={inspectorOpen}>
        <div className={styles.mapPanel}>
          <div className={styles.zoomControls} role="group" aria-label="Map zoom">
            <button className="yi-btn" type="button" aria-label="Zoom out" disabled={zoomPercent <= MIN_ZOOM} onClick={() => changeZoom((value) => value - ZOOM_STEP)}>−</button>
            <input aria-label="Zoom level" aria-valuetext={`${zoomPercent}%`} type="range" min={MIN_ZOOM} max={MAX_ZOOM} value={zoomPercent} onChange={(event) => changeZoom(Number(event.target.value))} />
            <button className="yi-btn" type="button" aria-label="Zoom in" disabled={zoomPercent >= MAX_ZOOM} onClick={() => changeZoom((value) => value + ZOOM_STEP)}>+</button>
            <output aria-label="Current zoom">{zoomPercent}%</output>
            <button className="yi-btn" type="button" onClick={fitDiagram}>Fit diagram</button>
            <button className="yi-btn" type="button" onClick={() => changeZoom(DEFAULT_ZOOM)}>Reset zoom</button>
            <button className={`yi-btn ${styles.inspectorToggle}`} type="button"
              aria-controls="schema-table-details" aria-expanded={inspectorOpen}
              onClick={() => setInspectorOpen((open) => !open)}>
              {inspectorOpen ? "Hide table details" : "Show table details"}
            </button>
          </div>
          <div className={styles.viewport} ref={viewport} tabIndex={0} role="region" aria-label="Scrollable database map" onKeyDown={zoomWithKeyboard}>
            <div className={styles.bounds} style={{ width: graph.width * zoom, height: graph.height * zoom }}>
              <div className={styles.canvas} style={{ width: graph.width, height: graph.height, transform: `scale(${zoom})` }}>
                <svg className={styles.edges} width={graph.width} height={graph.height} aria-hidden="true">
                  <defs>
                    {["foreignKey", "dependency"].map((type) => <marker key={type} id={type} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M 0 0 L 8 4 L 0 8 Z" className={styles.arrow} />
                    </marker>)}
                  </defs>
                  {(selected ? selectionEdges : graph.edges).map((edge, index) => <path key={index}
                    d={edgePath(graph.nodes.get(edge.from), graph.nodes.get(edge.to))}
                    className={styles[edge.type]} opacity={selected ? 1 : 0.2}
                    markerEnd={selected ? `url(#${edge.type})` : undefined} />)}
                </svg>
                {graph.headers.map(({ schema: name, x }) => <h2 className={styles.group} style={{ left: x }} key={name}>{name}</h2>)}
                {[...graph.nodes].map(([id, row]) => {
                  const emphasized = (!query || id.toLowerCase().includes(query)) && (!schema || schema === row.schema);
                  const visible = selected === id || (emphasized && (!selected || neighbours.has(id) || query));
                  return <button key={id} type="button" title={id} aria-pressed={selected === id} onClick={() => choose(id)}
                    className={styles.node} data-dimmed={!visible}
                    style={{ left: row.x, top: row.y, width: CARD_WIDTH, height: CARD_HEIGHT }}>
                    <span>{row.name}</span><small>{kindLabel(row.kind)}</small>
                  </button>;
                })}
              </div>
            </div>
          </div>
        </div>
        <aside id="schema-table-details" className={styles.inspector} aria-label="Table details" hidden={!inspectorOpen}>
          {!node ? <p>Select a table to inspect its relationships.</p> : (
            <>
              <div className={styles.inspectorHeader}>
                <h2>{selected}</h2>
                <button className="yi-btn" type="button" onClick={() => setSelected("")}>Clear</button>
              </div>
              <TableProvenance
                summary={provenance.tables[selected]}
                checkedOn={provenance.checked_on}
                inputs={selectionEdges.filter((edge) => edge.type === "dependency" && edge.to === selected).map((edge) => edge.from)}
                tracksSources={selectionEdges.some((edge) => edge.type === "foreignKey" && edge.from === selected && edge.to === "prov.source_record")}
                onSelect={choose}
              />
              <h3>Relationships</h3>
              {selectionEdges.length ? <ul className={styles.relationships}>
                {selectionEdges.map((edge, index) => {
                  const outgoing = edge.from === selected;
                  const label = edge.type === "dependency" ? (outgoing ? "Used by view" : "Reads from")
                    : (outgoing ? "References" : "Referenced by");
                  const other = outgoing ? edge.to : edge.from;
                  return <li key={index}>
                    <small>{label}</small>
                    <button type="button" onClick={() => choose(other)}>{other}</button>
                    {edge.detail && <code title={edge.label}>{edge.detail}</code>}
                  </li>;
                })}
              </ul> : <p>No recorded foreign keys or view dependencies.</p>}
              <h3>Columns</h3>
              <ul className={styles.columns}>
                {node.columns.map((column) => <li key={column.name}>
                  <code>{column.name}</code>
                  <small>{[column.type, node.primary_key.includes(column.name) && "primary key", column.nullable && "nullable"].filter(Boolean).join(" · ")}</small>
                </li>)}
              </ul>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

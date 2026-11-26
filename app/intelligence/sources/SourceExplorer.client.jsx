"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Database, FileText, Layers3, LibraryBig, Network } from "lucide-react";
import styles from "./sources.module.css";

const TABLES = {
  series: ["Data Explorer", "published.series", "Groups observations by source, measure, commodity or product, basis and unit. Each row holds a series for one country.", "/intelligence/data"],
  reserves: ["Reserves ranking", "published.reserves_to_production", "Joins reserves and annual production for the same commodity and jurisdiction. The published view converts both inputs to tonnes and retains their individual reporting years and source codes.", "/intelligence/reserves"],
  catalogue: ["Source catalogue", "published.source", "Lists sources cleared for commercial reuse, with their publishers, licences and attribution. Browse the catalogue below."],
  mining: ["Mining statistics", "mining.country_commodity_statistic", "Holds country-level measures including mineral production, trade and reserves, with a reference year and quantity unit."],
  petroleum: ["Petroleum statistics", "petroleum.country_product_statistic", "Holds country-level petroleum product measures such as dry natural gas production and imports."],
  power: ["Power statistics", "power.country_source_statistic", "Holds country-level electricity statistics by generation source, such as wind or solar."],
  countries: ["Jurisdictions", "core.jurisdiction", "Provides shared jurisdiction IDs and the ISO alpha-3 country codes used by the published data."],
  commodities: ["Commodities", "core.commodity", "Provides shared commodity IDs, names and codes for mining observations."],
  provenance: ["Source provenance", "prov.*", "A statistic’s source_record_id points to prov.source_record. That record points to prov.source_run, which points to prov.source and its publisher and licence metadata."],
};

const CONNECTIONS = [
  ["series", "mining", "Includes mining production and trade series"],
  ["series", "petroleum", "Includes petroleum product series"],
  ["series", "power", "Includes electricity series by generation source"],
  ["reserves", "mining", "Uses reserves and production observations"],
  ["catalogue", "provenance", "Publishes eligible entries from prov.source"],
  ["mining", "countries", "Joins on jurisdiction_id"],
  ["mining", "commodities", "Joins on commodity_id"],
  ["mining", "provenance", "Traces observations by source_record_id"],
  ["petroleum", "countries", "Joins on jurisdiction_id"],
  ["petroleum", "provenance", "Traces observations by source_record_id"],
  ["power", "countries", "Joins on jurisdiction_id"],
  ["power", "provenance", "Traces observations by source_record_id"],
];

const BROWSABLE_TABLES = new Set(["series", "reserves", "catalogue"]);
const SECTORS = { mining: "Mining", petroleum: "Petroleum", power: "Power" };
const SOURCE_ROLES = { reserve_source_code: "Reserves input", production_source_code: "Annual production input" };

const positions = Object.fromEntries(Object.keys(TABLES).map((id, index) => [
  id, { x: 16 + Math.floor(index / 3) * 240, y: 48 + (index % 3) * 108 },
]));

function DatabaseGraph({ selected, onSelect }) {
  return (
    <div className={styles.scroll} tabIndex={0} role="region" aria-label="Scrollable database diagram">
      <div className={styles.canvas}>
        <div className={styles.columns} aria-hidden="true">
          <span>Published views</span><span>Observations</span><span>Reference &amp; provenance</span>
        </div>
        <svg className={styles.edges} viewBox="0 0 720 348" aria-hidden="true">
          {CONNECTIONS.map(([from, to]) => {
            const start = positions[from];
            const end = positions[to];
            const active = from === selected || to === selected;
            const y = start.y + 36;
            const endY = end.y + 36;
            const path = from === "catalogue"
              ? `M ${start.x + 104} ${y + 36} V 332 H ${end.x + 104} V ${endY + 36}`
              : `M ${start.x + 208} ${y} C ${start.x + 226} ${y}, ${end.x - 18} ${endY}, ${end.x} ${endY}`;
            return <path key={from + to} d={path} className={active ? styles.activeEdge : undefined} />;
          })}
        </svg>
        {Object.entries(TABLES).map(([id, [name, schema]], index) => {
          const Icon = [Layers3, Database, LibraryBig][Math.floor(index / 3)];
          return (
            <button
              type="button"
              key={id}
              className={`${styles.node} ${styles.table}`}
              style={{ left: positions[id].x, top: positions[id].y }}
              aria-pressed={selected === id}
              aria-haspopup={BROWSABLE_TABLES.has(id) || Object.hasOwn(SECTORS, id) ? "dialog" : undefined}
              onClick={() => onSelect(id)}
            >
              <span><Icon size={15} aria-hidden="true" /> {name}</span>
              <code>{schema}</code>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SourceDetails({ code, sources, coverage, onBrowse }) {
  const source = sources[code];
  const uses = coverage?.[code];
  const licenceUrl = /^https?:\/\//i.test(source?.licenceUrl || "") ? source.licenceUrl : null;
  return (
    <>
      <h2>{source?.name || code}</h2>
      <dl className={styles.fields}>
        <dt>Source code</dt><dd>{code}</dd>
        <dt>Publisher</dt><dd>{source?.publisher || "Unavailable"}</dd>
        <dt>Licence</dt><dd>{licenceUrl ? <a href={licenceUrl}>{source?.licence || "View licence"}</a> : source?.licence || "Unavailable"}</dd>
        <dt>Attribution</dt><dd>{source?.attribution || "Unavailable"}</dd>
      </dl>
      <h3>Published data from this source</h3>
      {uses ? (
        <ul className={styles.coverage}>
          {Object.entries(uses.series).sort().map(([sector, count]) => (
            <li key={sector}>
              <button className={styles.sourceCode} type="button" onClick={() => onBrowse("series", code, Object.hasOwn(SECTORS, sector) ? sector : "")}>
                {SECTORS[sector] || sector} series
              </button>
              {" "}({count} series)
            </li>
          ))}
          {(uses.reserves > 0 || uses.production > 0) && (
            <li>
              <button className={styles.sourceCode} type="button" onClick={() => onBrowse("reserves", code)}>Reserves ranking</button>
              {" "}({uses.reserves} reserves inputs, {uses.production} production inputs)
            </li>
          )}
        </ul>
      ) : <p>{coverage ? "This source has no rows in the published series or reserves ranking." : "Published data coverage is temporarily unavailable."}</p>}
    </>
  );
}

function PublishedTableDialog({ table, sector, initialSource, sources, coverage, onBrowse, onClose }) {
  const dialog = useRef(null);
  const details = useRef(null);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState(initialSource);
  const [activeSource, setActiveSource] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [name, schema] = TABLES[table];

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ table, page, source, sector });

    async function load() {
      try {
        const response = await fetch(`/api/intelligence/published-table?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load rows.");
        const data = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setError("Could not load rows. Try again.");
      }
    }

    load();
    return () => controller.abort();
  }, [table, page, source, sector, retry]);

  useEffect(() => {
    details.current?.focus();
  }, [activeSource]);

  function changePage(nextPage) {
    setResult(null);
    setError("");
    setActiveSource(null);
    setPage(nextPage);
  }

  function changeSource(code) {
    if (source === code && page === 1) return;
    setSource(code);
    changePage(1);
  }

  const sourceCodes = [...new Set([...Object.keys(sources), ...Object.keys(coverage || {})])].filter((code) => {
    if (!coverage || table === "catalogue" || code === source) return true;
    const uses = coverage[code];
    if (table === "reserves") return uses?.reserves || uses?.production;
    return sector ? uses?.series[sector] : Object.keys(uses?.series || {}).length;
  }).sort();

  return (
    <dialog ref={dialog} className={styles.rawDialog} aria-labelledby="published-table-title" onClose={onClose}>
      <div className={styles.rawHeader}>
        <div>
          <h2 id="published-table-title">{sector ? `${SECTORS[sector]} published series` : name}</h2>
          <code>{schema}</code>
        </div>
        <button className="yi-btn" type="button" autoFocus onClick={() => dialog.current.close()}>Close</button>
      </div>
      <div className={styles.rawHeader}>
        <label>
          Source{" "}
          <select className="yi-select" value={source} onChange={(event) => changeSource(event.target.value)}>
            <option value="">All sources</option>
            {source && !sourceCodes.includes(source) && <option value={source}>{source}</option>}
            {sourceCodes.map((code) => <option key={code} value={code}>{sources[code]?.name || code} ({code})</option>)}
          </select>
        </label>
        <nav className="yi-actions" aria-label="Published rows pagination">
          <button className="yi-btn" type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
          <span>Page {page}</span>
          <button className="yi-btn" type="button" disabled={!result?.hasNext} onClick={() => changePage(page + 1)}>Next</button>
        </nav>
      </div>
      {activeSource && (
        <section ref={details} tabIndex={-1} className={styles.rawSource} aria-label="Selected source details">
          <button className="yi-btn" type="button" onClick={() => {
            activeSource.trigger.focus();
            setActiveSource(null);
          }}>Hide source details</button>
          {activeSource.role && <p>{activeSource.role} for {activeSource.row}</p>}
          <SourceDetails code={activeSource.code} sources={sources} coverage={coverage} onBrowse={(nextTable, code, nextSector = "") => {
            if (table === nextTable && sector === nextSector) changeSource(code);
            else onBrowse(nextTable, code, nextSector);
          }} />
        </section>
      )}
      {error ? (
        <div className="yi-actions">
          <p role="alert">{error}</p>
          <button className="yi-btn" type="button" onClick={() => {
            setError("");
            setRetry((count) => count + 1);
          }}>Retry</button>
        </div>
      ) : !result ? <p role="status">Loading rows…</p> : !result.rows.length ? (
        <p role="status">No rows match this source.</p>
      ) : (
        <div className={styles.rawGrid} role="region" aria-label="Published table rows" tabIndex={0}>
          <table className="yi-table">
            <thead><tr>{result.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>{result.rows.map((row, index) => (
              <tr key={index}>
                {result.columns.map((column) => (
                  <td key={column}>
                    {row[column] && result.sourceColumns.includes(column) ? (
                      <button className={styles.sourceCode} type="button" onClick={(event) => setActiveSource({
                        code: row[column],
                        role: SOURCE_ROLES[column],
                        row: [row.commodity_name, row.country_name, column === "reserve_source_code" ? row.reserve_year : row.production_year].filter(Boolean).join(" · "),
                        trigger: event.currentTarget,
                      })}>
                        {sources[row[column]]?.name ? `${sources[row[column]].name} (${row[column]})` : row[column]}
                      </button>
                    ) : <code>{row[column] === null || typeof row[column] === "object" ? JSON.stringify(row[column]) : String(row[column])}</code>}
                  </td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </dialog>
  );
}

export default function SourceExplorer({ reports, initialReport, sources, coverage, catalogueAvailable }) {
  const [reportSlug, setReportSlug] = useState(initialReport);
  const [selectedTable, setSelectedTable] = useState("series");
  const [openTable, setOpenTable] = useState(null);
  const report = reports.find(({ slug }) => slug === reportSlug);
  const [selectedSource, setSelectedSource] = useState(report?.codes[0]);
  const [catalogueSource, setCatalogueSource] = useState("");
  const [name, schema, description, href] = TABLES[selectedTable];
  const sourceCodes = [...new Set([...Object.keys(sources), ...Object.keys(coverage || {})])].sort();

  function chooseReport(slug) {
    setReportSlug(slug);
    setSelectedSource(reports.find((item) => item.slug === slug)?.codes[0]);
  }

  function openDiagramTable(table) {
    setSelectedTable(table);
    if (BROWSABLE_TABLES.has(table)) browse(table);
    else if (Object.hasOwn(SECTORS, table)) browse("series", "", table);
  }

  function browse(table, source = "", sector = "") {
    setOpenTable({ table, source, sector });
  }

  return (
    <>
      <section id="source-diagram" tabIndex={-1} className={styles.explorer} aria-label="Source diagram">
        <div className={styles.toolbar}>
          <div className={styles.mode}>
            <button type="button" aria-pressed={!report} onClick={() => chooseReport("")}>
              <Network size={17} aria-hidden="true" /> Database
            </button>
            <span>{report ? "Report → credited sources" : "Click a table to inspect its data or relationships"}</span>
          </div>
          <label>
            <span>Report</span>
            <select value={reportSlug} onChange={(event) => chooseReport(event.target.value)}>
              <option value="">Choose a report</option>
              {reports.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
            </select>
          </label>
        </div>
        <div className={styles.workspace}>
          {report ? (
            <div className={styles.reportGraph}>
              <div className={styles.reportNode}>
                <FileText size={18} aria-hidden="true" />
                <a href={`/intelligence/raw/${report.slug}`}>{report.title}</a>
              </div>
              {report.codes.length ? (
                <ul>
                  {report.codes.map((code) => (
                    <li key={code}>
                      <button type="button" className={styles.node} aria-pressed={code === selectedSource} onClick={() => setSelectedSource(code)}>
                        <span>{sources[code]?.name || code}</span>
                        <code>{code}</code>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p>No sources are listed for this report.</p>}
            </div>
          ) : <DatabaseGraph selected={selectedTable} onSelect={openDiagramTable} />}
          <aside className={styles.inspector} aria-label="Selection details" aria-live="polite">
            {report ? (
              selectedSource && <SourceDetails code={selectedSource} sources={sources} coverage={coverage} onBrowse={browse} />
            ) : (
              <>
                <code>{schema}</code>
                <h2>{name}</h2>
                <p>{description}</p>
                <h3>Connections</h3>
                <ul className={styles.connections}>
                  {CONNECTIONS.filter(([from, to]) => from === selectedTable || to === selectedTable).map(([from, to, relation]) => {
                    const other = from === selectedTable ? to : from;
                    return (
                      <li key={other}>
                        <button type="button" onClick={() => setSelectedTable(other)}>{TABLES[other][0]}</button>
                        <small>{relation}</small>
                      </li>
                    );
                  })}
                </ul>
                <div className="yi-actions">
                  {href && <Link href={href}>Open {name.toLowerCase()}</Link>}
                  {BROWSABLE_TABLES.has(selectedTable) && (
                    <button className="yi-btn" type="button" aria-haspopup="dialog" onClick={() => browse(selectedTable)}>View published rows</button>
                  )}
                  {Object.hasOwn(SECTORS, selectedTable) && (
                    <button className="yi-btn" type="button" aria-haspopup="dialog" onClick={() => browse("series", "", selectedTable)}>View related published series</button>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </section>
      {openTable && <PublishedTableDialog
        key={`${openTable.table}:${openTable.sector}:${openTable.source}`}
        table={openTable.table}
        sector={openTable.sector}
        initialSource={openTable.source}
        sources={sources}
        coverage={coverage}
        onBrowse={browse}
        onClose={() => setOpenTable(null)}
      />}
      <section className={styles.catalogue}>
        <h2>Source catalogue</h2>
        {!catalogueAvailable && <p>The published catalogue is unavailable. Showing sources from the report registry.</p>}
        <label>
          <span>Dataset</span>
          <select value={catalogueSource} onChange={(event) => setCatalogueSource(event.target.value)}>
            <option value="">Choose a dataset</option>
            {sourceCodes.map((code) => <option key={code} value={code}>{sources[code]?.name || code} ({code})</option>)}
          </select>
        </label>
        {catalogueSource && (
          <div className={styles.catalogueDetails}>
            <SourceDetails code={catalogueSource} sources={sources} coverage={coverage} onBrowse={browse} />
            {reports.some(({ codes }) => codes.includes(catalogueSource)) && (
              <>
                <h3>Reports that credit this dataset</h3>
                <ul>
                  {reports.filter(({ codes }) => codes.includes(catalogueSource)).map((item) => (
                    <li key={item.slug}>
                      <button type="button" onClick={() => {
                        chooseReport(item.slug);
                        setSelectedSource(catalogueSource);
                        document.getElementById("source-diagram")?.focus();
                      }}>{item.title}</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}

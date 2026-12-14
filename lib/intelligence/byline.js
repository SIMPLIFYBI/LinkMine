import { AUTHOR, formatReportDate } from "@/lib/intelligence/author";

// A compact byline and any correction history are injected when a standalone report is served.

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const STYLE = `<style>
.ym-byline,.ym-corrections{font-family:var(--sans,var(--font-display,"IBM Plex Sans",system-ui,sans-serif));color:var(--ink-2,var(--muted,#55646f))}
.ym-byline{font-size:12px;line-height:1.4;margin:10px 0 22px}
.ym-byline time{font-family:var(--mono,var(--font-data,"IBM Plex Mono",ui-monospace,monospace));font-size:11px}
.ym-num{font-family:var(--mono,var(--font-data,"IBM Plex Mono",ui-monospace,monospace))}
.ym-draft{display:inline-block;margin-left:6px;padding:0 6px;border:1px solid var(--rule-2,var(--rule,#ccc));border-radius:4px;font-size:11px;letter-spacing:.04em;text-transform:uppercase}
.ym-corrections{max-width:60rem;margin:28px auto 40px;padding:16px max(16px,env(safe-area-inset-left,0px));border-top:1px solid var(--rule,#ddd);font-size:13px;line-height:1.5}
.ym-corrections h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px;color:var(--ink,#16160f)}
.ym-corrections ul{margin:0;padding-left:18px}
</style>`;

function dateLine(report) {
  const published = formatReportDate(report.publishedAt);
  const updated = report.corrections.at(-1)?.date;
  if (!published) return `<span class="ym-draft">Draft</span>`;
  let line = `<time class="ym-num" datetime="${esc(report.publishedAt)}">${esc(published)}</time>`;
  if (updated) {
    line += ` · updated <time class="ym-num" datetime="${esc(updated)}">${esc(formatReportDate(updated))}</time>`;
  }
  return line;
}

export function bylineHtml(report) {
  return `<p class="ym-byline">By ${esc(AUTHOR.name)} · ${dateLine(report)}</p>`;
}

function correctionsHtml(report) {
  if (!report.publishedAt) return "";
  if (!report.corrections?.length) {
    return `<div class="ym-corrections"><h3>Corrections</h3><p>None since publication. If you find an error, tell me and I will correct it here.</p></div>`;
  }
  const items = report.corrections
    .map((c) => `<li><span class="ym-num">${esc(formatReportDate(c.date))}</span>: ${esc(c.text)}</li>`)
    .join("");
  return `<div class="ym-corrections"><h3>Corrections</h3><ul>${items}</ul></div>`;
}

// The byline follows the first headline; corrections stay at the end of the report.
export function injectAuthor(html, report) {
  let out = html.replace(/<\/h1>/i, (m) => `${m}\n${STYLE}\n${bylineHtml(report)}`);
  const corrections = correctionsHtml(report);
  if (!corrections) return out;
  out = /<\/body>/i.test(out) ? out.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${corrections}</body>`) : out + corrections;
  return out;
}

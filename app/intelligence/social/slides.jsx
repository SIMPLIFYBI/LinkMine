import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

// IBM Plex (SIL Open Font License), bundled so slide rendering never depends on a font fetch.
const FONT_DIR = path.join(process.cwd(), "app", "intelligence", "social", "fonts");
let fontsPromise;

export function loadFonts() {
  fontsPromise ||= Promise.all([
    ["IBMPlexSans-Regular.ttf", "Plex Sans", 400],
    ["IBMPlexSans-SemiBold.ttf", "Plex Sans", 600],
    ["IBMPlexSans-Bold.ttf", "Plex Sans", 700],
    ["IBMPlexMono-Medium.ttf", "Plex Mono", 500],
    ["IBMPlexMono-SemiBold.ttf", "Plex Mono", 600],
  ].map(async ([file, name, weight]) => ({ name, weight, style: "normal", data: await readFile(path.join(FONT_DIR, file)) })));
  return fontsPromise;
}

export const SIZES = { square: { width: 1080, height: 1080 }, portrait: { width: 1080, height: 1350 }, article: { width: 1920, height: 1080 } };

const PAPER = "#fbfaf6";
const INK = "#16160f";
const INK2 = "#4a4a42";
const INK3 = "#6f6f64";
const RULE = "#cfcec8";
const ACCENT = { rent: "#2a78d6", trade: "#eb6834", lost: "#eb6834", gain: "#2a78d6" };
const CONSULTANT = { bg: "#082b2b", panel: "#103b39", ink: "#f6f2e7", muted: "#b3c8bd", lime: "#d8f36a", orange: "#ff805e", rule: "#39615a" };
const ARTICLE_COVER = { bg: "#f2f5f3", paper: "#ffffff", ink: "#17231f", muted: "#53615b", rule: "#cbd5cf", grid: "#e4eae6", teal: "#52766d", rust: "#ad573f", stone: "#d7dfda", darkStone: "#aebdb5" };
const PAD = 72;

const flex = { display: "flex" };

function Frame({ w, h, page, total, source, dark, lead, consultant, children }) {
  const muted = consultant ? CONSULTANT.muted : dark ? "#a9a99f" : INK3;
  const ink = consultant ? CONSULTANT.ink : dark ? PAPER : INK;
  const rule = consultant ? CONSULTANT.rule : dark ? "#4a4a42" : RULE;
  return (
    <div style={{ ...flex, flexDirection: "column", width: w, height: h, padding: PAD, background: consultant ? CONSULTANT.bg : lead ? "linear-gradient(145deg, #101b28, #173c43)" : dark ? INK : PAPER, color: ink, fontFamily: "Plex Sans" }}>
      <div style={{ ...flex, justifyContent: "space-between", alignItems: "center", paddingBottom: 22, borderBottom: `2px solid ${consultant ? CONSULTANT.rule : dark ? "#4a4a42" : INK}` }}>
        <div style={{ ...flex, fontSize: 21, fontWeight: 600, letterSpacing: 2, color: consultant ? CONSULTANT.lime : muted }}>YOUMINE INTELLIGENCE</div>
        <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 24, color: muted }}>{`${page} / ${total}`}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ ...flex, fontSize: consultant ? 17 : 21, lineHeight: 1.3, color: muted, paddingTop: 18, borderTop: `1px solid ${rule}` }}>{source}</div>
    </div>
  );
}

function ConsultantEyebrow({ children }) {
  return <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 22, fontWeight: 600, letterSpacing: 2, color: CONSULTANT.lime, marginBottom: 18 }}>{children}</div>;
}

function ConsultantCover({ s, h }) {
  const portrait = h > 1200;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 20, paddingBottom: 8 }}>
      <div style={{ ...flex, flex: 1, alignItems: "center" }}>
        <div style={{ ...flex, flexDirection: "column", width: "57%", paddingRight: 22 }}>
          <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
          <div style={{ ...flex, fontSize: portrait ? 82 : 78, lineHeight: 0.99, fontWeight: 700, color: CONSULTANT.ink }}>{s.title}</div>
          <div style={{ ...flex, fontSize: 29, lineHeight: 1.3, color: CONSULTANT.muted, marginTop: 24 }}>{s.subtitle}</div>
        </div>
        <div style={{ ...flex, flexDirection: "column", alignItems: "center", justifyContent: "center", width: "43%", height: 480, position: "relative" }}>
          <div style={{ ...flex, position: "absolute", width: 405, height: 405, border: `2px solid ${CONSULTANT.rule}`, borderRadius: 999, top: 34, left: 0 }} />
          <div style={{ ...flex, position: "absolute", width: 310, height: 310, border: `2px solid ${CONSULTANT.lime}`, borderRadius: 999, top: 82, left: 48 }} />
          <div style={{ ...flex, position: "absolute", width: 210, height: 210, background: CONSULTANT.orange, borderRadius: 999, top: 132, left: 98, alignItems: "center", justifyContent: "center" }}>
            <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 72, fontWeight: 600, color: CONSULTANT.bg }}>{s.orbitLabel}</div>
          </div>
          <div style={{ ...flex, position: "absolute", flexDirection: "column", right: -2, top: 20, fontFamily: "Plex Mono", fontSize: 17, lineHeight: 1.9, fontWeight: 600, color: CONSULTANT.lime, textAlign: "right" }}>
            {s.orbitItems.map((item) => <div key={item}>{item}</div>)}
          </div>
          <div style={{ ...flex, position: "absolute", width: 18, height: 18, borderRadius: 99, background: CONSULTANT.lime, left: 30, bottom: 60 }} />
          <div style={{ ...flex, position: "absolute", width: 12, height: 12, borderRadius: 99, background: CONSULTANT.orange, right: 24, bottom: 88 }} />
        </div>
      </div>
      <div style={{ ...flex, alignItems: "center", background: CONSULTANT.panel, padding: "20px 24px", borderLeft: `7px solid ${CONSULTANT.orange}` }}>
        <div style={{ ...flex, width: 12, height: 58, background: CONSULTANT.lime, marginRight: 18 }} />
        <div style={{ ...flex, fontSize: 29, lineHeight: 1.25, fontWeight: 600 }}>{s.note}</div>
      </div>
    </div>
  );
}

function ConsultantArticleCover({ kit }) {
  const cover = kit.articleCover;
  const max = Math.max(...cover.chartRows.map((row) => row.amount));
  const valueColor = (tone) => tone === "orange" ? ARTICLE_COVER.rust : tone === "lime" ? ARTICLE_COVER.teal : ARTICLE_COVER.ink;
  const barColor = (tone) => tone === "orange" ? ARTICLE_COVER.rust : tone === "lime" ? ARTICLE_COVER.teal : ARTICLE_COVER.darkStone;

  return (
    <div style={{ ...flex, flexDirection: "column", width: 1920, height: 1080, padding: "44px 58px 34px", background: ARTICLE_COVER.bg, color: ARTICLE_COVER.ink, fontFamily: "Plex Sans" }}>
      <div style={{ ...flex, alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${ARTICLE_COVER.rule}`, paddingBottom: 17 }}>
        <div style={{ ...flex, fontSize: 22, fontWeight: 600, letterSpacing: 1.4, color: ARTICLE_COVER.ink }}>YOUMINE INTELLIGENCE</div>
        <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 16, color: ARTICLE_COVER.muted }}>RESEARCH BRIEF · DECEMBER 2026</div>
      </div>
      <div style={{ ...flex, flex: 1, alignItems: "center", justifyContent: "space-between", gap: 70, paddingTop: 28, paddingBottom: 26 }}>
        <div style={{ ...flex, flexDirection: "column", width: 700, paddingLeft: 8 }}>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 17, fontWeight: 500, letterSpacing: 1.2, color: ARTICLE_COVER.teal, marginBottom: 25 }}>{cover.eyebrow}</div>
          {cover.title.map((line, index) => (
            <div key={line} style={{ ...flex, fontSize: index === 0 ? 72 : 77, lineHeight: 1.02, fontWeight: 700, color: index === 0 ? ARTICLE_COVER.ink : ARTICLE_COVER.rust }}>{line}</div>
          ))}
          <div style={{ ...flex, width: 62, height: 4, background: ARTICLE_COVER.teal, marginTop: 25, marginBottom: 23 }} />
          <div style={{ ...flex, fontSize: 34, lineHeight: 1.24, fontWeight: 600 }}>{cover.subtitle}</div>
          <div style={{ ...flex, fontSize: 22, lineHeight: 1.45, color: ARTICLE_COVER.muted, marginTop: 22 }}>The first sign may be fewer graduate openings.</div>
        </div>
        <div style={{ ...flex, flexDirection: "column", width: 1000, minHeight: 640, background: ARTICLE_COVER.paper, padding: "34px 38px 30px", border: `1px solid ${ARTICLE_COVER.rule}`, borderTop: `4px solid ${ARTICLE_COVER.teal}` }}>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 15, fontWeight: 500, letterSpacing: 1.2, color: ARTICLE_COVER.rust }}>{cover.chartEyebrow}</div>
          <div style={{ ...flex, fontSize: 31, lineHeight: 1.12, fontWeight: 700, marginTop: 11, marginBottom: 32 }}>{cover.chartTitle}</div>
          <div style={{ ...flex, flexDirection: "column", gap: 28, flex: 1 }}>
            {cover.chartRows.map((row) => (
              <div key={row.label} style={{ ...flex, flexDirection: "column", gap: 8 }}>
                <div style={{ ...flex, alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ ...flex, flexDirection: "column" }}>
                    <div style={{ ...flex, fontSize: 23, fontWeight: 600 }}>{row.label}</div>
                    <div style={{ ...flex, fontSize: 17, color: ARTICLE_COVER.muted, marginTop: 3 }}>{row.detail}</div>
                  </div>
                  <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 28, fontWeight: 600, color: valueColor(row.tone) }}>{row.value}</div>
                </div>
                <div style={{ ...flex, width: "100%", height: 17, background: ARTICLE_COVER.grid }}>
                  <div style={{ ...flex, width: `${(row.amount / max) * 100}%`, height: 17, background: barColor(row.tone) }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 23, fontWeight: 600, color: ARTICLE_COVER.ink, background: ARTICLE_COVER.grid, padding: "16px 18px", marginTop: 25 }}>{cover.callout}</div>
          <div style={{ ...flex, fontSize: 16, lineHeight: 1.35, color: ARTICLE_COVER.muted, marginTop: 14 }}>{cover.caveat}</div>
        </div>
      </div>
      <div style={{ ...flex, justifyContent: "space-between", alignItems: "center", borderTop: `1px solid ${ARTICLE_COVER.rule}`, paddingTop: 14, color: ARTICLE_COVER.muted, fontSize: 15 }}>
        <div style={{ ...flex }}>Interactive scenario in the full report · Sources and assumptions on YouMine</div>
        <div style={{ ...flex, fontFamily: "Plex Mono", color: ARTICLE_COVER.teal }}>youmine.io</div>
      </div>
    </div>
  );
}

function ConsultantEvidence({ s, h }) {
  const portrait = h > 1200;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 24, paddingBottom: 8 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
        <div style={{ ...flex, fontSize: portrait ? 59 : 54, lineHeight: 1.03, fontWeight: 700 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 26, color: CONSULTANT.muted, marginTop: 12 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", gap: 30, paddingTop: 22, paddingBottom: 20 }}>
        {s.rows.map((row) => (
          <div key={row.label} style={{ ...flex, flexDirection: "column", gap: 9 }}>
            <div style={{ ...flex, alignItems: "baseline", justifyContent: "space-between" }}>
              <div style={{ ...flex, fontSize: 27, fontWeight: 600, color: CONSULTANT.ink }}>{row.label}</div>
              <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 32, fontWeight: 600, color: row.tone === "lime" ? CONSULTANT.lime : row.tone === "orange" ? CONSULTANT.orange : CONSULTANT.ink }}>{row.value}</div>
            </div>
            <div style={{ ...flex, height: 22, background: CONSULTANT.panel, width: "100%" }}>
              <div style={{ ...flex, width: `${row.amount}%`, height: 22, background: row.tone === "lime" ? CONSULTANT.lime : row.tone === "orange" ? CONSULTANT.orange : CONSULTANT.muted }} />
            </div>
          </div>
        ))}
      </div>
      <div style={{ ...flex, background: CONSULTANT.panel, borderLeft: `6px solid ${CONSULTANT.orange}`, padding: "16px 20px", fontSize: 21, lineHeight: 1.3, color: CONSULTANT.muted }}>{s.footnote}</div>
    </div>
  );
}

function ConsultantAdoption({ s, h }) {
  const portrait = h > 1200;
  const max = 25;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 24, paddingBottom: 8 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
        <div style={{ ...flex, fontSize: portrait ? 62 : 56, lineHeight: 1.04, fontWeight: 700 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 25, color: CONSULTANT.muted, marginTop: 12 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", gap: 30, paddingBlock: 24 }}>
        {[["Mining", s.mining, CONSULTANT.lime], ["All businesses", s.all, CONSULTANT.orange]].map(([label, value, color]) => (
          <div key={label} style={{ ...flex, flexDirection: "column", gap: 10 }}>
            <div style={{ ...flex, justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ ...flex, fontSize: 30, fontWeight: 600 }}>{label}</div>
              <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 58, fontWeight: 600, color }}>{`${value}%`}</div>
            </div>
            <div style={{ ...flex, height: 28, width: "100%", background: CONSULTANT.panel }}>
              <div style={{ ...flex, height: 28, width: `${(value / max) * 100}%`, background: color }} />
            </div>
          </div>
        ))}
      </div>
      <div style={{ ...flex, alignItems: "center", gap: 18, background: CONSULTANT.panel, padding: "18px 22px" }}>
        <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 45, fontWeight: 600, color: CONSULTANT.lime }}>+6</div>
        <div style={{ ...flex, fontSize: 25, color: CONSULTANT.muted }}>percentage points above the national average</div>
      </div>
      <div style={{ ...flex, fontSize: 22, lineHeight: 1.3, color: CONSULTANT.muted, marginTop: 18 }}>{s.note}</div>
    </div>
  );
}

function ConsultantLayoffs({ s, h }) {
  const portrait = h > 1200;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 20, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
        <div style={{ ...flex, fontSize: portrait ? 54 : 48, lineHeight: 1.04, fontWeight: 700 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 23, color: CONSULTANT.muted, marginTop: 10 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, alignItems: "center", justifyContent: "space-between", background: CONSULTANT.panel, padding: "18px 22px", marginTop: 18 }}>
        <div style={{ ...flex, flexDirection: "column" }}>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 52, fontWeight: 600, color: CONSULTANT.orange }}>300</div>
          <div style={{ ...flex, fontSize: 19, color: CONSULTANT.muted }}>positions announced</div>
        </div>
        <div style={{ ...flex, flexDirection: "column", textAlign: "right" }}>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 30, fontWeight: 600, color: CONSULTANT.lime }}>{s.share}</div>
          <div style={{ ...flex, fontSize: 17, color: CONSULTANT.muted }}>of workforce, by division</div>
          <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 16, color: CONSULTANT.ink }}>{s.workforce}</div>
        </div>
      </div>
      <div style={{ ...flex, flexDirection: "column", gap: 16, paddingTop: 18, paddingBottom: 18 }}>
        {s.signals.map((signal) => (
          <div key={signal.date} style={{ ...flex, alignItems: "flex-start", borderTop: `1px solid ${CONSULTANT.rule}`, paddingTop: 12, gap: 14 }}>
            <div style={{ ...flex, width: 84, flexShrink: 0, fontFamily: "Plex Mono", fontSize: 15, fontWeight: 600, color: signal.tone === "orange" ? CONSULTANT.orange : CONSULTANT.lime }}>{signal.date}</div>
            <div style={{ ...flex, flexDirection: "column" }}>
              <div style={{ ...flex, fontSize: 21, lineHeight: 1.2, fontWeight: 700 }}>{signal.label}</div>
              <div style={{ ...flex, fontSize: 17, lineHeight: 1.3, color: CONSULTANT.muted, marginTop: 4 }}>{signal.detail}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ ...flex, borderLeft: `6px solid ${CONSULTANT.lime}`, padding: "14px 18px", background: CONSULTANT.panel, fontSize: portrait ? 20 : 18, lineHeight: 1.3, color: CONSULTANT.muted }}>{s.note}</div>
    </div>
  );
}

function ConsultantModel({ s, h }) {
  const portrait = h > 1200;
  const max = Math.max(...s.rows.map((row) => row.amount));
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 22, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
        <div style={{ ...flex, fontSize: portrait ? 57 : 51, lineHeight: 1.04, fontWeight: 700 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 24, color: CONSULTANT.muted, marginTop: 10 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", gap: 27, paddingTop: 20, paddingBottom: 20 }}>
        {s.rows.map((row) => (
          <div key={row.label} style={{ ...flex, flexDirection: "column", gap: 9 }}>
            <div style={{ ...flex, justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ ...flex, flexDirection: "column", paddingRight: 12 }}>
                <div style={{ ...flex, fontSize: 24, fontWeight: 600 }}>{row.label}</div>
                <div style={{ ...flex, fontSize: 19, color: CONSULTANT.muted, marginTop: 3 }}>{row.detail}</div>
              </div>
              <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 31, fontWeight: 600, color: row.tone === "lime" ? CONSULTANT.lime : row.tone === "orange" ? CONSULTANT.orange : CONSULTANT.ink }}>{row.value}</div>
            </div>
            <div style={{ ...flex, width: "100%", height: 20, background: CONSULTANT.panel }}>
              <div style={{ ...flex, width: `${(row.amount / max) * 100}%`, height: 20, background: row.tone === "lime" ? CONSULTANT.lime : row.tone === "orange" ? CONSULTANT.orange : CONSULTANT.muted }} />
            </div>
          </div>
        ))}
      </div>
      <div style={{ ...flex, flexDirection: "column", background: CONSULTANT.lime, color: CONSULTANT.bg, padding: "18px 22px" }}>
        <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 17, fontWeight: 600, letterSpacing: 1 }}>THE BREAK-EVEN</div>
        <div style={{ ...flex, fontSize: 29, lineHeight: 1.2, fontWeight: 700, marginTop: 5 }}>{s.callout}</div>
      </div>
      <div style={{ ...flex, fontSize: 19, lineHeight: 1.3, color: CONSULTANT.muted, marginTop: 14 }}>{s.footnote}</div>
    </div>
  );
}

function ConsultantWork({ s, h }) {
  const portrait = h > 1200;
  const column = (title, items, color) => (
    <div style={{ ...flex, flexDirection: "column", flex: 1, background: CONSULTANT.panel, borderTop: `7px solid ${color}`, padding: "22px 18px" }}>
      <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: portrait ? 19 : 17, lineHeight: 1.25, fontWeight: 600, color, minHeight: 48 }}>{title}</div>
      <div style={{ ...flex, flexDirection: "column", gap: portrait ? 23 : 18, paddingTop: 18 }}>
        {items.map((item, index) => (
          <div key={item} style={{ ...flex, alignItems: "flex-start", gap: 10 }}>
            <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 17, fontWeight: 600, color, paddingTop: 2 }}>{`0${index + 1}`}</div>
            <div style={{ ...flex, fontSize: portrait ? 23 : 21, lineHeight: 1.22, color: CONSULTANT.ink }}>{item}</div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 24, paddingBottom: 8 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <ConsultantEyebrow>{s.eyebrow}</ConsultantEyebrow>
        <div style={{ ...flex, fontSize: portrait ? 61 : 55, lineHeight: 1.03, fontWeight: 700 }}>{s.title}</div>
      </div>
      <div style={{ ...flex, flex: 1, gap: 14, paddingTop: 24, paddingBottom: 22 }}>
        {column(s.leftTitle, s.leftItems, CONSULTANT.orange)}
        {column(s.rightTitle, s.rightItems, CONSULTANT.lime)}
      </div>
      <div style={{ ...flex, borderLeft: `6px solid ${CONSULTANT.lime}`, padding: "14px 18px", background: CONSULTANT.panel, fontSize: 22, lineHeight: 1.3, color: CONSULTANT.muted }}>{s.note}</div>
    </div>
  );
}

function Lead({ s, h }) {
  const trackWidth = SIZES.square.width - PAD * 2;
  const portrait = h > 1200;
  return (
    <div style={{ ...flex, flexDirection: "column" }}>
      <div style={{ ...flex, width: 76, height: 5, background: "#79e6ca", marginBottom: 22 }} />
      <div style={{ ...flex, fontWeight: 700, fontSize: portrait ? 74 : 64, lineHeight: 1.05, letterSpacing: -2 }}>{s.title}</div>
      <div style={{ ...flex, color: "#c4d4df", fontSize: 28, lineHeight: 1.25, marginTop: 20 }}>{s.context}</div>
      <div style={{ ...flex, flexDirection: "column", marginTop: portrait ? 58 : 32, gap: portrait ? 32 : 18 }}>
        {s.bars.map(([label, value], i) => (
          <div key={label} style={{ ...flex, flexDirection: "column" }}>
            <div style={{ ...flex, alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ ...flex, fontSize: 30, fontWeight: 600 }}>{label}</div>
              <div style={{ ...flex, fontFamily: "Plex Mono", fontSize: 44, fontWeight: 600, color: i === 0 ? "#79e6ca" : "#ffb579" }}>{`${value}${s.unit}`}</div>
            </div>
            <div style={{ ...flex, width: trackWidth, height: 14, background: "#36515b", borderRadius: 7 }}>
              <div style={{ ...flex, width: trackWidth * value / s.max, height: 14, background: i === 0 ? "#79e6ca" : "#ffb579", borderRadius: 7 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ s, kicker }) {
  const innerW = SIZES.square.width - PAD * 2;
  const size = Math.min(300, Math.floor(innerW / (s.big.length * 0.62)));
  const accent = ACCENT[s.accent] || ACCENT.rent;
  return (
    <div style={{ ...flex, flexDirection: "column" }}>
      <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: 500, fontSize: 28, letterSpacing: 3, color: INK3, textTransform: "uppercase", marginBottom: 28 }}>{kicker}</div>
      <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: -4, color: accent }}>{s.big}</div>
      <div style={{ ...flex, fontSize: 54, fontWeight: 700, lineHeight: 1.15, marginTop: 40 }}>{s.label}</div>
      <div style={{ ...flex, fontSize: 32, lineHeight: 1.35, color: INK2, marginTop: 26 }}>{s.sub}</div>
    </div>
  );
}

function Bars({ s, h }) {
  const accent = ACCENT[s.accent] || ACCENT.rent;
  const paired = Boolean(s.fromLabel);
  const fromColor = s.fromColor || RULE;
  const fromHeight = s.fromColor ? 24 : 14;
  const portrait = h > 1200;
  const k = portrait ? 1.22 : 1;
  const labelW = 340;
  const valW = 118;
  const trackW = SIZES.square.width - PAD * 2 - labelW - valW;
  const max = s.max || 100;
  const px = (v) => Math.max(3, Math.round((v / max) * trackW));
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 30, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <div style={{ ...flex, fontSize: 54, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
        {s.subtitle && <div style={{ ...flex, fontSize: 28, color: INK2, marginTop: 12 }}>{s.subtitle}</div>}
        {paired && <div style={{ ...flex, alignItems: "center", marginTop: 20, fontSize: 26, color: INK2 }}>
          <div style={{ ...flex, width: 28, height: s.fromColor ? 22 : 14, background: fromColor, marginRight: 10 }} />
          <div style={{ ...flex, marginRight: 34 }}>{s.fromLabel}</div>
          <div style={{ ...flex, width: 28, height: 22, background: accent, marginRight: 10 }} />
          <div style={{ ...flex }}>{s.toLabel}</div>
        </div>}
      </div>
      <div style={{ ...flex, flexDirection: "column", justifyContent: "space-around", flex: 1, paddingTop: 16 }}>
        {s.rows.map((r) => (
          <div key={r.label} style={{ ...flex, alignItems: "center" }}>
            <div style={{ ...flex, flexDirection: "column", width: labelW, paddingRight: 10 }}>
              <div style={{ ...flex, fontSize: Math.round(33 * k), fontWeight: 700, lineHeight: 1.12 }}>{r.label}</div>
              {r.detail && <div style={{ ...flex, fontSize: Math.round(23 * k), color: INK3, lineHeight: 1.2 }}>{r.detail}</div>}
            </div>
            <div style={{ ...flex, flexDirection: "column", width: trackW }}>
              {paired && <div style={{ ...flex, width: px(r.from), height: Math.round(fromHeight * k), background: fromColor }} />}
              <div style={{ ...flex, width: px(r.to), height: Math.round((paired ? 24 : 28) * k), background: accent, marginTop: paired ? 6 : 0 }} />
            </div>
            <div style={{ ...flex, flexDirection: "column", width: valW, alignItems: "flex-end" }}>
              {paired && <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: s.fromColor ? 600 : 500, fontSize: Math.round((s.fromColor ? 30 : 22) * k), color: s.fromColor || INK3, lineHeight: 1.1 }}>{`${r.from}${s.unit ?? "%"}`}</div>}
              <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: 600, fontSize: Math.round(30 * k), color: s.fromColor ? accent : INK, lineHeight: 1.1, marginTop: paired ? 6 : 0 }}>{`${r.to}${s.unit ?? "%"}`}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Timeline({ s }) {
  const trackWidth = 570;
  const colors = { australia: ACCENT.gain, qatar: ACCENT.lost };
  const labels = { australia: "Australia", qatar: "Qatar" };
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 30, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <div style={{ ...flex, fontSize: 54, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 28, color: INK2, marginTop: 12 }}>{s.subtitle}</div>
        <div style={{ ...flex, alignItems: "center", marginTop: 22 }}>
          {Object.entries(labels).map(([key, label]) => (
            <div key={key} style={{ ...flex, alignItems: "center", marginRight: 30 }}>
              <div style={{ ...flex, width: 22, height: 22, background: colors[key], marginRight: 9 }} />
              <div style={{ ...flex, fontSize: 25, color: INK2 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ ...flex, flexDirection: "column", justifyContent: "space-around", flex: 1, paddingTop: 14 }}>
        {s.rows.map((row) => (
          <div key={row.year} style={{ ...flex, alignItems: "center", borderBottom: `1px solid ${RULE}`, paddingBottom: 13 }}>
            <div style={{ ...flex, width: 100, fontFamily: "Plex Mono", fontSize: 30, fontWeight: 600 }}>{row.year}</div>
            <div style={{ ...flex, flexDirection: "column", flex: 1 }}>
              {Object.keys(labels).map((key) => (
                <div key={key} style={{ ...flex, alignItems: "center", marginTop: 7 }}>
                  <div style={{ ...flex, width: trackWidth, height: 15, background: "#e4e1da" }}>
                    <div style={{ ...flex, width: `${Math.max(2, (row[key] / s.max) * 100)}%`, height: 15, background: colors[key] }} />
                  </div>
                  <div style={{ ...flex, width: 82, justifyContent: "flex-end", fontFamily: "Plex Mono", fontSize: 24, fontWeight: 600, color: colors[key] }}>{Math.round(row[key])}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div style={{ ...flex, fontSize: 27, lineHeight: 1.3, color: INK2, padding: "18px 22px", background: "#edf1f4", borderLeft: `6px solid ${ACCENT.gain}` }}>
        Australia’s output more than doubled from 2015 to 2019; Qatar’s barely moved.
      </div>
    </div>
  );
}

function Ranked({ s }) {
  const trackWidth = 390;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 30, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <div style={{ ...flex, fontSize: 54, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 28, color: INK2, marginTop: 12 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", justifyContent: "space-around", flex: 1, paddingTop: 20 }}>
        {s.rows.map((row, index) => {
          const color = row.highlight ? ACCENT.gain : index === 4 ? INK3 : "#a5a59b";
          return (
            <div key={row.label} style={{ ...flex, alignItems: "center", borderBottom: `1px solid ${RULE}`, paddingBottom: 16 }}>
              <div style={{ ...flex, width: 58, fontFamily: "Plex Mono", fontSize: 30, color: INK3 }}>{`0${index + 1}`}</div>
              <div style={{ ...flex, width: 250, fontSize: 31, fontWeight: row.highlight ? 700 : 600 }}>{row.label}</div>
              <div style={{ ...flex, width: trackWidth, height: 24, background: "#e4e1da" }}>
                <div style={{ ...flex, width: `${Math.max(2, (row.value / s.max) * 100)}%`, height: 24, background: color }} />
              </div>
              <div style={{ ...flex, flex: 1, justifyContent: "flex-end", fontFamily: "Plex Mono", fontSize: 29, fontWeight: 600, color }}>{`+${row.value}`}</div>
            </div>
          );
        })}
      </div>
      <div style={{ ...flex, fontSize: 27, lineHeight: 1.3, color: INK2, padding: "18px 22px", background: "#edf1f4", borderLeft: `6px solid ${ACCENT.gain}` }}>
        Australia added almost 13 times as much gas as Qatar over these periods.
      </div>
    </div>
  );
}

function Gap({ s }) {
  const trackWidth = 520;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 30, paddingBottom: 6 }}>
      <div style={{ ...flex, flexDirection: "column" }}>
        <div style={{ ...flex, fontSize: 54, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
        <div style={{ ...flex, fontSize: 28, color: INK2, marginTop: 12 }}>{s.subtitle}</div>
      </div>
      <div style={{ ...flex, flexDirection: "column", justifyContent: "space-around", flex: 1, paddingTop: 20 }}>
        {s.rows.map((row) => {
          const color = row.estimate ? ACCENT.lost : ACCENT.gain;
          return (
            <div key={row.label} style={{ ...flex, alignItems: "center", borderBottom: `1px solid ${RULE}`, paddingBottom: 20 }}>
              <div style={{ ...flex, width: 260, fontSize: row.estimate ? 26 : 32, fontWeight: row.estimate ? 500 : 700, color: row.estimate ? INK2 : INK }}>{row.label}</div>
              <div style={{ ...flex, width: trackWidth, height: 30, background: "#e4e1da" }}>
                <div style={{ ...flex, width: `${Math.max(2, (row.value / s.max) * 100)}%`, height: 30, background: color }} />
              </div>
              <div style={{ ...flex, flex: 1, justifyContent: "flex-end", fontFamily: "Plex Mono", fontSize: 36, fontWeight: 600, color }}>{row.value}</div>
            </div>
          );
        })}
      </div>
      <div style={{ ...flex, fontSize: 26, lineHeight: 1.3, color: INK2, padding: "18px 22px", background: "#f3eee9", borderLeft: `6px solid ${ACCENT.lost}` }}>
        {s.note}
      </div>
    </div>
  );
}

function Points({ s, h }) {
  const accent = ACCENT[s.accent] || ACCENT.rent;
  const k = h > 1200 ? 1.12 : 1;
  return (
    <div style={{ ...flex, flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 30, paddingBottom: 6 }}>
      <div style={{ ...flex, fontSize: 60, fontWeight: 700, lineHeight: 1.1 }}>{s.title}</div>
      <div style={{ ...flex, flexDirection: "column", justifyContent: "space-around", flex: 1, paddingTop: 20 }}>
        {s.points.map((p, i) => (
          <div key={p.head} style={{ ...flex, alignItems: "flex-start" }}>
            <div style={{ ...flex, width: 92, fontFamily: "Plex Mono", fontWeight: 600, fontSize: 44, lineHeight: 1.1, color: accent }}>{`0${i + 1}`}</div>
            <div style={{ ...flex, flexDirection: "column", flex: 1 }}>
              <div style={{ ...flex, fontSize: Math.round(40 * k), fontWeight: 700, lineHeight: 1.15 }}>{p.head}</div>
              <div style={{ ...flex, fontSize: Math.round(31 * k), lineHeight: 1.35, color: INK2, marginTop: 8 }}>{p.text}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Cta({ kit }) {
  const cta = kit.cta || {};
  return (
    <div style={{ ...flex, flexDirection: "column" }}>
      <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: 500, fontSize: 28, letterSpacing: 3, color: "#eb6834", textTransform: "uppercase", marginBottom: 30 }}>{cta.eyebrow || "The full analysis"}</div>
      <div style={{ ...flex, fontSize: cta.title ? 76 : 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{cta.title || "Read the whole thing on YouMine"}</div>
      <div style={{ ...flex, fontSize: 44, fontWeight: 600, lineHeight: 1.2, color: "#a9a99f", marginTop: 36 }}>{kit.kicker}</div>
      <div style={{ ...flex, fontSize: 32, lineHeight: 1.35, color: "#cfcec8", marginTop: 14 }}>{cta.detail || "Method, sources, every number and every caveat."}</div>
      <div style={{ ...flex, alignItems: "center", marginTop: 56 }}>
        <div style={{ ...flex, fontFamily: "Plex Mono", fontWeight: 600, fontSize: 56 }}>youmine.io</div>
        <div style={{ ...flex, marginLeft: 36, padding: "12px 26px", border: "2px solid #eb6834", color: "#eb6834", fontSize: 30, fontWeight: 600 }}>Link in the comments</div>
      </div>
    </div>
  );
}

// Last slide is always the call to action; the kit supplies the others.
export function slideCount(kit) {
  return kit.slides.length + 1;
}

export function buildSlide(kit, index, fmt) {
  if (fmt === "article" && kit.articleCover) {
    return {
      width: SIZES.article.width,
      height: SIZES.article.height,
      element: <ConsultantArticleCover kit={kit} />,
    };
  }
  const { width: w, height: h } = SIZES[fmt] || SIZES.square;
  const total = slideCount(kit);
  const isCta = index === total;
  const s = kit.slides[index - 1];
  const isConsultant = kit.visualStyle === "consultant";
  const isLead = s?.type === "lead";
  let body;
  if (isCta) body = <Cta kit={kit} />;
  else if (s.type === "consultant-cover") body = <ConsultantCover s={s} h={h} />;
  else if (s.type === "consultant-evidence") body = <ConsultantEvidence s={s} h={h} />;
  else if (s.type === "consultant-adoption") body = <ConsultantAdoption s={s} h={h} />;
  else if (s.type === "consultant-layoffs") body = <ConsultantLayoffs s={s} h={h} />;
  else if (s.type === "consultant-model") body = <ConsultantModel s={s} h={h} />;
  else if (s.type === "consultant-work") body = <ConsultantWork s={s} h={h} />;
  else if (isLead) body = <Lead s={s} h={h} />;
  else if (s.type === "stat") body = <Stat s={s} kicker={kit.kicker} />;
  else if (s.type === "bars") body = <Bars s={s} h={h} />;
  else if (s.type === "timeline") body = <Timeline s={s} />;
  else if (s.type === "ranked") body = <Ranked s={s} />;
  else if (s.type === "gap") body = <Gap s={s} />;
  else body = <Points s={s} h={h} />;
  return {
    width: w,
    height: h,
    element: (
      <Frame w={w} h={h} page={index} total={total} source={s?.sourceLine || kit.sourceLine} dark={isCta || isLead || isConsultant} lead={isLead} consultant={isConsultant}>
        {body}
      </Frame>
    ),
  };
}

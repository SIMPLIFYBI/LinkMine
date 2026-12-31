// Social post kits for YouMine Intelligence reports. Every number is copied from the report the kit names;
// recheck a kit whenever its report changes.
// Voice: posted from James Blue's own LinkedIn and X accounts, so the copy is first person ("I"), never "we".
// The YouMine company page reshares rather than posting its own copy.

// Use the standalone report URL so the tracking parameters reach the report.
export const PUBLIC_BASE = "https://youmine.io/intelligence";

export const LINKEDIN_LIMIT = 3000;
export const X_LIMIT = 280;
const X_LINK_LENGTH = 23;

export function reportUrl(slug, network) {
  return `${PUBLIC_BASE}/raw/${slug}?utm_source=${network}&utm_medium=social&utm_campaign=${slug}`;
}

// X counts every link as 23 characters, however long it is.
export function xLength(text) {
  return Array.from(text.replace(/https?:\/\/\S+/g, "x".repeat(X_LINK_LENGTH))).length;
}

export function fillUrl(text, url) {
  return text.replaceAll("{url}", url);
}

export const KITS = {
  "ai-mining-consultants": {
    kicker: "Will AI mean miners hire fewer consultants?",
    visualStyle: "consultant",
    articleCover: {
      eyebrow: "THE MINING WORKFORCE, IN TRANSITION",
      title: ["FEWER HOURS.", "MORE STUDIES?"],
      subtitle: "Will AI mean miners hire fewer consultants?",
      chartEyebrow: "AN ILLUSTRATIVE SCENARIO",
      chartTitle: "What a 40% time saving means",
      chartRows: [
        { label: "Before", detail: "10 studies × 100 days", value: "1,000", amount: 1000, tone: "white" },
        { label: "Same 10 studies", detail: "60 days each", value: "600", amount: 600, tone: "orange" },
        { label: "Workload restored", detail: "17 studies × 60 days", value: "1,020", amount: 1020, tone: "lime" },
      ],
      callout: "10 studies → about 17",
      caveat: "Hypothetical inputs. Not a forecast of demand or headcount.",
      alt: "Article cover titled Fewer hours. More studies? An original illustration shows a mining consultant at work in a stylized open pit. The adjacent chart compares 1,000 annual consulting days before, 600 days for the same ten studies after a 40 percent time reduction, and 1,020 days if the client commissions 17 studies. This is a hypothetical scenario, not a demand or headcount forecast.",
    },
    cta: {
      eyebrow: "The full analysis",
      title: "Does saved time become new work?",
      detail: "Evidence, sources and interactive scenarios on YouMine Intelligence.",
    },
    sourceLine: "YouMine Intelligence · Evidence and scenarios are not mining forecasts.",
    slides: [
      {
        type: "consultant-cover",
        eyebrow: "MINING × AI · FIELD NOTE",
        title: "Fewer consulting hours?",
        subtitle: "Will AI mean miners hire fewer consultants?",
        orbitLabel: "AI",
        orbitItems: ["ROUTINE", "REVIEW", "ACCOUNTABILITY"],
        note: "The first vacancy may be the one never advertised.",
        alt: "Cover slide asking whether AI means miners hire fewer consultants. A circular AI motif is surrounded by Routine, Review and Accountability. The first vacancy may be the one never advertised.",
      },
      {
        type: "consultant-evidence",
        eyebrow: "01 / THE HIRING SIGNAL",
        title: "Hiring slowed more often than roles disappeared",
        subtitle: "What 58 US enterprise customers told Anthropic",
        rows: [
          { label: "Reported reduced hiring", value: "≈ 67%", amount: 67, tone: "lime" },
          { label: "Reported increased hiring", value: "10 / 58", amount: 17, tone: "orange" },
          { label: "Role automated with job loss", value: "2 / 58", amount: 3, tone: "white" },
        ],
        footnote: "Self-reported effects can overlap. Customers are a selected sample, not a mining forecast.",
        sourceLine: "Source: Anthropic, November 2026 · 58 US enterprise customer interviews.",
        alt: "Anthropic interviewed 58 US enterprise customers. About two-thirds reported reduced hiring, 10 reported increased hiring, and two reported a role automated away with job loss. Answers can overlap; customers are a selected sample.",
      },
      {
        type: "consultant-adoption",
        eyebrow: "02 / THE MINING CONTEXT",
        title: "AI use is not a headcount measure",
        subtitle: "Australian businesses reporting AI use · 2024–25",
        mining: 18,
        all: 12,
        note: "Reported use says nothing by itself about intensity or staffing impact.",
        sourceLine: "Source: Australian Bureau of Statistics · Characteristics of Australian Business, 2024–25.",
        alt: "Australian mining businesses reporting AI use: 18 percent, compared with 12 percent of all businesses in 2024 to 2025. This measures reported use, not intensity or staffing impact. Source: Australian Bureau of Statistics.",
      },
      {
        type: "consultant-layoffs",
        eyebrow: "03 / PEOPLE ENTERING THE MARKET",
        title: "300 BHP positions announced for redundancy",
        subtitle: "Four Pilbara iron-ore operations · October 2026",
        workforce: "≈16,000",
        share: "≈1.9%",
        signals: [
          { date: "NOV 2026", label: "BHP office restructure", detail: "Further cuts reported; additional number not disclosed.", tone: "orange" },
          { date: "MAY 2026", label: "Rio Tinto Perth roles", detail: "Up to 20% reported as potentially affected; not a confirmed total.", tone: "lime" },
        ],
        note: "Cost and iron-ore pressures were cited. These reports do not attribute cuts to AI.",
        sourceLine: "Sources: Mining Weekly/Bloomberg; SteelOrbis; Mining.com. Reported cuts and possible restructures are not directly comparable.",
        alt: "BHP announced 300 position redundancies across four Pilbara iron-ore operations in October 2026, against a workforce of about 16,000 employees and contractors, roughly 1.9 percent by simple division. A later BHP office restructure had no additional number disclosed. Mining.com reported up to 20 percent of Rio Tinto Perth white-collar roles could be affected; that is not a confirmed total. The reports cite cost pressures, not AI.",
      },
      {
        type: "consultant-model",
        eyebrow: "03 / AN ILLUSTRATIVE MODEL",
        title: "Faster studies need more briefs to hold the workload",
        subtitle: "Annual billable days · hypothetical portfolio",
        rows: [
          { label: "Before", detail: "10 studies × 100 days", value: "1,000", amount: 1000, tone: "white" },
          { label: "Same studies, faster", detail: "10 × 60 days after a 40% reduction", value: "600", amount: 600, tone: "orange" },
          { label: "Workload restored", detail: "17 studies × 60 days", value: "1,020", amount: 1020, tone: "lime" },
        ],
        callout: "10 studies → about 17 to hold billable days",
        footnote: "Illustrative inputs, not a forecast of demand, prices or headcount.",
        sourceLine: "Source: YouMine scenario model · Hypothetical inputs; unrounded calculations in report.",
        alt: "Illustrative annual workload model. Before: 10 studies times 100 days equals 1,000 billable days. The same 10 studies at 60 days each after a 40 percent reduction equal 600 days. About 17 studies at 60 days each restore workload to 1,020 days. This is a hypothetical scenario, not a forecast.",
      },
      {
        type: "consultant-work",
        eyebrow: "04 / THE TASK SHIFT",
        title: "Routine tasks move. Accountability stays.",
        leftTitle: "MORE SCOPE TO AUTOMATE",
        leftItems: ["Clean and reconcile data", "Search records and literature", "Run standard model iterations", "Draft reports and first interpretations"],
        rightTitle: "SPECIALIST JUDGEMENT",
        rightItems: ["Test orebody assumptions", "Weigh technical trade-offs", "Resolve safety and permitting", "Stand behind consequential decisions"],
        note: "The same specialist may work on both sides of this divide.",
        sourceLine: "Source: YouMine editorial assessment · JORC responsibility remains; employees can also fulfil the role.",
        alt: "Two-column task map. More scope to automate: clean and reconcile data, search records and literature, run standard model iterations, draft reports and first interpretations. Specialist judgement: test orebody assumptions, weigh technical trade-offs, resolve safety and permitting, and stand behind consequential decisions. The same specialist may work on both sides.",
      },
    ],
    linkedin:
      "Will AI kill the mining consultant? The evidence points to a less tidy answer: possibly fewer hours for routine briefs, fewer junior openings, and more value in specialist judgement.\n\n" +
      "There is no robust public causal evidence that AI has reduced Australian mining-consultant hiring. ABS data says 18% of mining businesses reported using AI in 2024–25, versus 12% across all businesses; that says nothing by itself about staffing.\n\n" +
      "The arithmetic matters. In one hypothetical model, cutting days per study by 40% means a client needs about 17 studies instead of 10 to keep total billable days level. Add a 10% rate rise and commissions need to grow about 52% to hold spend steady. These are illustrations, not forecasts.\n\n" +
      "AI can speed up data cleaning, searches and first drafts. It does not remove the need to test assumptions, weigh technical trade-offs or stand behind consequential decisions. And under JORC, accountability remains, though an employee can fulfil the Competent Person role too.\n\n" +
      "My conclusion: probably fewer external hours for the same routine brief; possibly more work for specialists. The decisive number is how much of the saving comes back as a new brief.\n\n" +
      "I run YouMine, a marketplace for resources companies and consultants. The report separates published evidence from editorial judgement and hypothetical scenarios.\n\n" +
      "Read the full analysis, sources and interactive scenarios: {url}",
    linkedinComment: "The full analysis, source notes and interactive scenarios: {url}",
    linkedinArticleTitle: "Will AI kill the mining consultant, or make the best ones harder to replace?",
    linkedinArticleSubtitle: "The first impact may be fewer junior opportunities, not mass redundancies. For mining, the harder question is whether faster work creates enough new briefs to replace the days saved.",
    linkedinArticleBody:
      "A Perth study manager might commission fifteen studies next year instead of ten, buy fewer consulting days and still pay a higher day rate. Would that count as hiring more consultants?\n\n" +
      "It depends what we count: people, engagements, days, rates or total spend. AI can reduce the time required for a brief while changing who does the remaining work. A company can buy fewer external days without dismissing anyone. A consultancy can hold headcount steady while taking on more work. Neither outcome is visible in a simple headline about jobs.\n\n" +
      "THE EARLY SIGNAL MAY BE AT THE ENTRY POINT\n\n" +
      "A consultancy wins another feasibility study. Last year it might have hired an analyst; this year the existing team absorbs the work. Payroll stays flat and nobody is made redundant, but a graduate loses one route into the industry. That is a plausible mechanism, not proof that it is already happening across mining.\n\n" +
      "Research outside mining offers clues, with important limits. Stanford Digital Economy Lab analysed US payroll records through June 2026 and found employment among 22–25-year-olds in highly AI-exposed occupations was 19% below the path of less-exposed peers of the same age. The researchers attributed much of the gap to slower hiring. It is a difference in trajectories, not a 19% fall in jobs, and the analysis cannot isolate AI from other recruitment changes.\n\n" +
      "In 58 interviews with US enterprise customers, Anthropic found reduced hiring was reported more often than roles disappearing. About two-thirds said hiring had slowed; ten reported increased hiring; two said a role had been automated away with job loss. The responses can overlap, and customers are a selected sample. These findings describe those companies, not mining employers as a whole.\n\n" +
      "Broader surveys are mixed for the same reason. Remote surveyed more than 3,200 business leaders across eight countries: 91% said contractor hiring had increased over the prior two years, 20% cited specialist AI projects, and 78% expected less reliance on flexible talent in the coming two years. The first figures look backwards and the last looks forwards. They are cross-industry responses, not a mining forecast.\n\n" +
      "IN MINING, ADOPTION IS NOT THE SAME AS DISPLACEMENT\n\n" +
      "The Australian Bureau of Statistics reported that 18% of mining businesses used AI in 2024–25, compared with 12% of businesses overall. That is a measure of reported use, regardless of intensity or staffing impact. A separate Jobs and Skills Australia survey put mining adoption much higher, but its population and questions differ; the two figures should not be read as a sudden increase.\n\n" +
      "There is no robust public causal evidence that Australian miners are hiring fewer consultants because of AI. Companies may bring work inside, commission more projects, or do both in different parts of the business. Public evidence on adoption does not tell us which choice they made about external contracts.\n\n" +
      "FASTER STUDIES CHANGE THE ARITHMETIC\n\n" +
      "Consider an illustrative annual portfolio: ten studies, one hundred consulting days each. If AI reduces days per study by 40%, each study takes sixty days. The client now needs about 16.7 studies, or seventeen in whole numbers, to keep total billable days level. If the average day rate also rises 10%, commissions must grow by about 52% to keep total spending level.\n\n" +
      "These are hypothetical Australian-dollar scenarios, not forecasts of market prices or headcount. They show the conditions under which saved time is offset by additional work. Whether a client has that many viable projects depends on its pipeline, capital budget, approvals, assays and decisions. A manager cannot commission work that does not exist.\n\n" +
      "A second illustration looks at one technical study. Start with eighty junior days at $1,000 per day and twenty senior days at $2,000: $120,000 in professional fees. If junior days fall by 60%, senior days stay flat, the senior rate rises 20%, and the client pays $2,000 separately for AI, total client cost becomes $82,000. The client saves $38,000, while senior fees rise from $40,000 to $48,000. A fixed-price contract could leave more of the saving with the consultancy. The result depends entirely on the inputs.\n\n" +
      "THE WORK THAT REMAINS IS NOT ALL THE SAME\n\n" +
      "There is more scope to automate dataset cleaning, literature and tenement searches, routine benchmarking, first-draft interpretations, standard model iterations and report production. Those tasks matter, but completing them is not the same as deciding whether the evidence is reliable.\n\n" +
      "Specialist judgement still matters when validating orebody assumptions, assessing geotechnical and metallurgical trade-offs, resolving safety and permitting questions, allocating capital, engaging stakeholders and integrating disciplines. Mining companies will also need people to implement, govern and validate AI systems. The same specialist may work on both sides of this divide: using automation for the repeatable work and spending more time on the consequential decision.\n\n" +
      "JORC reporting rules require a Competent Person’s prior written consent to the form and context of relevant public disclosures. Faster drafting does not remove that responsibility. But an employee can fulfil the role, so professional accountability alone cannot guarantee that the work stays external.\n\n" +
      "WHAT TO WATCH\n\n" +
      "Mining executives should separate production, independent review and implementation in tenders. Track unique suppliers and people alongside study counts, days, rates and invoices. Then ask whether saved budget funds another decision or simply disappears.\n\n" +
      "Consultants should make their judgement visible: which assumption did they reject, what evidence changed their mind, and how did that affect the project? If an internal team can demonstrate the same judgement, a premium will be difficult to defend. Technical leads can preserve a learning path by asking a graduate to interpret drill logs before seeing the model, then comparing where the two readings diverge.\n\n" +
      "So will miners hire more consultants? Probably fewer external hours for the same routine brief. Possibly more commissions and more work for specialists who implement systems and stand behind consequential decisions. The decisive number is how much of the saving comes back as a new brief.\n\n" +
      "This is a marketplace question, and I have a commercial interest in it: YouMine connects resources companies with consultants and contractors. The figures above come from research with different populations and methods; they are not pooled. The task assessment is editorial judgement, and the scenarios are illustrative rather than observed market outcomes.\n\n" +
      "Read the full report, sources and interactive scenarios on YouMine: {url}",
    hashtags: "#mining #consulting #artificialintelligence #futureofwork",
    x:
      "Will AI kill the mining consultant? Probably not in one clean sweep.\n\n" +
      "The first impact may be fewer junior openings and fewer hours for routine briefs. Whether total consulting work grows depends on one thing: do clients commission enough extra studies to use the time AI saves?\n\n" +
      "Evidence, caveats and scenarios below.",
    xReply: "Full analysis and interactive scenarios: {url}\n\nNo robust public causal evidence yet that AI has reduced Australian mining-consultant hiring.",
  },

  "bauxite-to-aluminium": {
    kicker: "From bauxite to aluminium",
    sourceLine: "Source: USGS Mineral Commodity Summaries 2026 (2024 shares); BGS World Mineral Statistics, by permission.",
    slides: [
      {
        type: "bars",
        title: "Three countries now refine nearly 80% of alumina",
        subtitle: "Share of reported output from the top three producers at each stage and period",
        sourceLine: "Source: BGS World Mineral Statistics, by permission. Producers ranked separately for each period.",
        fromLabel: "2000–02",
        toLabel: "2022–24",
        fromColor: "#b44920",
        accent: "gain",
        max: 100,
        rows: [
          { label: "Bauxite mining", from: 59.7, to: 72.5 },
          { label: "Alumina refining", from: 47.3, to: 79.4 },
          { label: "Primary aluminium", from: 39.5, to: 70.6 },
        ],
        alt: "The three biggest producers at each stage grew their share of reported output from 2000–02 to 2022–24. Bauxite mining rose from 59.7% to 72.5%, alumina refining from 47.3% to 79.4%, and primary aluminium from 39.5% to 70.6%. Source: British Geological Survey.",
      },
      {
        type: "bars",
        title: "Where bauxite is mined and alumina is refined",
        subtitle: "Share of world output in 2024",
        fromColor: "#b44920",
        fromLabel: "Bauxite mined",
        toLabel: "Alumina refined",
        max: 100,
        accent: "gain",
        rows: [
          { label: "Guinea", detail: "biggest miner", from: 33, to: 0.25 },
          { label: "Australia", detail: "2nd biggest miner", from: 23, to: 12 },
          { label: "China", detail: "3rd biggest miner", from: 19, to: 60 },
        ],
        alt: "Bar chart of share of world output in 2024, bauxite mined against alumina refined. Guinea 33 percent of bauxite, 0.25 percent of alumina. Australia 23 and 12. China 19 and 60.",
      },
      {
        type: "points",
        title: "How solid is this?",
        points: [
          { head: "Two sources agree", text: "USGS and the British Geological Survey both put Guinea first for bauxite and China first for alumina." },
          { head: "Not a one-year blip", text: "USGS estimates for 2025: Guinea 34% of world bauxite, 0.24% of alumina." },
          { head: "Refining went backwards", text: "Since 2000–02 Guinea’s bauxite output grew about sevenfold. Its alumina output halved." },
        ],
        alt: "Three notes. Two sources agree: the USGS and the British Geological Survey both put Guinea first for bauxite and China first for alumina. Not a one-year blip: USGS estimates for 2025 give Guinea 34 percent of bauxite and 0.24 percent of alumina. Refining went backwards: Guinea’s bauxite output grew about sevenfold since 2000 to 2002 while its alumina output halved.",
      },
    ],
    linkedin:
      "Guinea mines a third of the world’s bauxite. It makes 0.25% of the world’s alumina.\n\n" +
      "Bauxite is the rock. A refinery turns it into alumina, a white powder, and a smelter turns that into aluminium. I followed 2024 production through all three steps:\n\n" +
      "• Guinea: 33% of the bauxite, 0.25% of the alumina\n• Australia: 23% of the bauxite, 12% of the alumina, 2% of the aluminium\n• China: 19% of the bauxite, 60% of the alumina, 60% of the aluminium\n\n" +
      "Over two decades it got more lopsided. Guinea’s bauxite output grew about sevenfold while its alumina output halved. In October 2024 Guinea suspended one company’s bauxite exports, and the US Geological Survey says the main reason was the company’s unmet promise to build a refinery in Guinea.\n\n" +
      "One caution: production isn’t trade. About 70% of Guinea’s bauxite and alumina exports went to China, but these figures can’t say how much of China’s metal started as Guinean rock.\n\n" +
      "My full analysis, with a map of all three steps from 2000 to 2024, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the map, the figures and sources: {url}",
    hashtags: "#mining #aluminium #bauxite #commodities",
    x:
      "Guinea mined 33% of the world’s bauxite in 2024. It made 0.25% of the world’s alumina.\n\n" +
      "By the metal, China leads: 60% of the alumina and 60% of the aluminium.\n\n" +
      "Guinea’s bauxite output grew ~7x in 20 years. Its refining halved. Details below.",
    xReply: "Full analysis, with a map of all three steps from 2000 to 2024: {url}\n\nSources: USGS and the British Geological Survey.",
  },

  "australia-qatar-gas": {
    kicker: "Australia and Qatar on gas",
    cta: {
      eyebrow: "The catch-up, in one number",
      title: "Australia added 87 bcm a year. Qatar added 7.",
      detail: "See the annual timeline, the LNG surge and why the gap may be widening again.",
    },
    sourceLine: "Source: U.S. EIA International Energy Statistics. Dry natural gas production.",
    slides: [
      {
        type: "timeline",
        title: "They started level. Then Qatar pulled away.",
        subtitle: "Annual dry gas production · billion cubic metres",
        max: 180,
        rows: [
          { year: "2000", australia: 32.8, qatar: 29.1 },
          { year: "2010", australia: 52.7, qatar: 116.7 },
          { year: "2015", australia: 72.1, qatar: 164.1 },
          { year: "2019", australia: 145.1, qatar: 167.5 },
          { year: "2024", australia: 152.2, qatar: 168.3 },
        ],
        alt: "Paired horizontal bar chart of annual dry gas production in billion cubic metres. Australia and Qatar were close in 2000: 32.8 and 29.1. In 2010 they produced 52.7 and 116.7; in 2015, 72.1 and 164.1. Australia surged to 145.1 by 2019, close to Qatar at 167.5. In 2024 Australia produced 152.2 and Qatar 168.3. Source: U.S. EIA.",
      },
      {
        type: "ranked",
        title: "Australia’s gas boom ranked fourth worldwide",
        subtitle: "Change in average annual output · 2013–15 to 2022–24",
        max: 350,
        rows: [
          { label: "United States", value: 325, exact: 325.4 },
          { label: "China", value: 115, exact: 115.1 },
          { label: "Iran", value: 97, exact: 97.1 },
          { label: "Australia", value: 87, exact: 86.9, highlight: true },
          { label: "Qatar", value: 7, exact: 7 },
        ],
        alt: "Ranked bar chart of the biggest increases in average annual dry gas output from 2013–15 to 2022–24, in billion cubic metres. The United States added 325.4, China 115.1, Iran 97.1, Australia 86.9 and Qatar 7. Australia ranked fourth worldwide. Source: U.S. EIA.",
      },
      {
        type: "gap",
        title: "Most of the catch-up happened by 2019",
        subtitle: "Qatar’s lead in annual output · billion cubic metres",
        max: 100,
        rows: [
          { label: "2015", value: 92 },
          { label: "2019", value: 22 },
          { label: "2024", value: 16 },
          { label: "Early 2025 estimate", value: 26, estimate: true },
        ],
        note: "The EIA’s 2025 figure is an early estimate for an incomplete year. 2024 is the latest full-year comparison.",
        alt: "Bar chart of Qatar’s lead over Australia in annual dry gas production. The gap narrowed from 92 billion cubic metres in 2015 to 22 in 2019 and 16 in 2024. The EIA’s early estimate for incomplete 2025 puts the gap at 26. Source: U.S. EIA.",
      },
    ],
    linkedin:
      "In 2013–15 Australia produced 40% as much natural gas as Qatar. By 2022–24 it was producing 90% as much.\n\n" +
      "I charted both countries back to 2000. They started almost level. Qatar pulled away in the 2000s, then Australia closed most of the gap in four years: from 92 billion cubic metres a year in 2015 to 22 in 2019, as Queensland’s LNG exports began and more large LNG plants came online.\n\n" +
      "Only the United States, China and Iran added more gas a year over the same period.\n\n" +
      "Two cautions. The EIA’s early estimate for 2025 has the gap widening again, to 26 billion cubic metres. And Australia exports about 70% of the gas it produces, as LNG, which is why one of the world’s biggest producers can still worry about supply at home.\n\n" +
      "My full analysis, with the annual figures and the ten biggest producers, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the annual figures, the top ten producers and sources: {url}",
    hashtags: "#naturalgas #LNG #energy #Australia",
    x:
      "In 2013–15 Australia produced 40% as much gas as Qatar. By 2022–24: 90%.\n\n" +
      "The gap fell from 92 bcm a year in 2015 to 22 in 2019. The EIA’s early 2025 estimate has it widening again, to 26.\n\n" +
      "Chart and figures below.",
    xReply: "Full analysis, with annual figures for both countries and the top ten producers: {url}",
  },

  "the-handover": {
    kicker: "The Handover",
    sourceLine: "Source: BGS World Mineral Statistics; USGS. Shares of countries reporting to BGS.",
    slides: [
      {
        type: "bars",
        title: "Where mine production gained ground",
        subtitle: "Selected gains in share of reported world mine output",
        fromLabel: "2002\u201304",
        toLabel: "2022\u201324",
        fromColor: "#b44920",
        max: 100,
        rows: [
          { label: "Lead", detail: "China", from: 27.9, to: 42.7 },
          { label: "Bauxite", detail: "Guinea", from: 11.2, to: 30.6 },
          { label: "Silver", detail: "Mexico", from: 13.7, to: 27.4 },
        ],
        alt: "China\u2019s share of reported lead mine output rose from 27.9% to 42.7%, Guinea\u2019s bauxite share from 11.2% to 30.6%, and Mexico\u2019s silver share from 13.7% to 27.4%.",
      },
      {
        type: "bars",
        title: "Five minerals changed hands",
        fromLabel: "2002\u201304",
        toLabel: "2022\u201324",
        max: 100,
        rows: [
          { label: "Antimony", detail: "China", from: 85, to: 38 },
          { label: "Nickel", detail: "Indonesia", from: 10, to: 55 },
          { label: "Cobalt", detail: "DR Congo", from: 34, to: 72 },
          { label: "Uranium", detail: "Kazakhstan", from: 9, to: 39 },
          { label: "Phosphate rock", detail: "China", from: 18, to: 44 },
        ],
        alt: "Bar chart of one country's share of world mine output, 2002 to 2004 against 2022 to 2024. Antimony, China: 85 to 38 percent. Nickel, Indonesia: 10 to 55. Cobalt, DR Congo: 34 to 72. Uranium, Kazakhstan: 9 to 39. Phosphate rock, China: 18 to 44.",
      },
      {
        type: "points",
        title: "How solid is this?",
        points: [
          { head: "Tested with other years", text: "The same five countries come out as the biggest movers whichever years I compare." },
          { head: "Cross-checked", text: "The US Geological Survey puts the same country first in antimony, nickel, cobalt and phosphate rock." },
          { head: "The honest limit", text: "BGS publishes no world total, so these are shares of the countries that report to it." },
        ],
        alt: "Three notes on reliability. Tested with other years: the same five countries come out as the biggest movers whichever years are compared. Cross-checked: the US Geological Survey puts the same country first in four of the minerals. The honest limit: BGS publishes no world total, so these are shares of the countries that report to it.",
      },
    ],
    linkedin:
      "In 2002\u201304 China mined 85% of the world's reported antimony. By 2022\u201324 it mined 38%.\n\n" +
      "I compared who mines what, twenty years apart, across 20 minerals. In five of them, one country gained or lost between a quarter and half of world output:\n\n" +
      "\u2022 Antimony: China 85% \u2192 38%\n\u2022 Nickel: Indonesia 10% \u2192 55%\n\u2022 Cobalt: DR Congo 34% \u2192 72%\n\u2022 Uranium: Kazakhstan 9% \u2192 39%\n\u2022 Phosphate rock: China 18% \u2192 44%\n\n" +
      "Two cautions. The British Geological Survey publishes no world total, so these are shares of the countries that report to it. And the US Geological Survey agrees on who comes first, but not always by how much: it puts Indonesia's nickel share higher still.\n\n" +
      "My full analysis, with the method, sources and every country, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the method, sources and every country: {url}",
    hashtags: "#mining #criticalminerals #commodities #resources",
    x:
      "In 2002\u201304 China mined 85% of the world's reported antimony. In 2022\u201324: 38%.\n\n" +
      "Five minerals, 20 years: one country gained or lost a quarter to half of world output. Nickel: Indonesia 10% to 55%. Cobalt: DR Congo 34% to 72%. Uranium: Kazakhstan 9% to 39%.\n\n" +
      "Method and sources below.",
    xReply: "Full report with the method, sources and all 20 minerals: {url}\n\nShares are of countries reporting to the British Geological Survey, cross-checked against USGS.",
  },

  "mine-dependent-six": {
    kicker: "The Mine-Dependent Six",
    sourceLine: "Source: World Bank Open Data (CC BY 4.0); BGS World Mineral Statistics (gold).",
    slides: [
      {
        type: "bars",
        title: "Two gold producers the export test missed",
        subtitle: "Mining profits as a share of GDP and ores and metals as a share of goods exports. The export measure excludes gold.",
        fromLabel: "Mining profits",
        toLabel: "Ores and metals exports",
        fromColor: "#b44920",
        max: 10,
        sourceLine: "Source: World Bank Open Data (CC BY 4.0). Mining profits averaged over 2015\u201321; exports over 2021\u201323.",
        rows: [
          { label: "Mali", from: 6.8, to: 0.6 },
          { label: "Burkina Faso", from: 5.3, to: 1.7 },
        ],
        alt: "Mining profits averaged 6.8% of GDP in Mali and 5.3% in Burkina Faso in 2015\u201321. Ores and metals made up 0.6% and 1.7% of their goods exports in 2021\u201323. The export measure excludes gold.",
      },
      {
        type: "bars",
        title: "Ores and metals, share of exports",
        fromLabel: "2015\u201319",
        toLabel: "2021\u201323",
        max: 100,
        accent: "trade",
        rows: [
          { label: "DR Congo", detail: "mining profits 8.4% of GDP", from: 62, to: 77 },
          { label: "Zambia", detail: "profits 8.1%", from: 76, to: 75 },
          { label: "Chile", detail: "profits 5.4%", from: 52, to: 55 },
          { label: "Peru", detail: "profits 5.0%", from: 43, to: 47 },
          { label: "Mongolia", detail: "profits 9.7%", from: 45, to: 36 },
          { label: "Papua New Guinea", detail: "profits 5.6%", from: 42, to: 29 },
        ],
        alt: "Bar chart of ores and metals as a share of exports, 2015 to 2019 against 2021 to 2023. DR Congo 62 to 77 percent, Zambia 76 to 75, Chile 52 to 55, Peru 43 to 47, Mongolia 45 to 36, Papua New Guinea 42 to 29. Mining profits average 5 to 10 percent of GDP in each.",
      },
      {
        type: "points",
        title: "What the export figures miss",
        points: [
          { head: "Gold doesn't count", text: "Mining profits in Mali and Burkina Faso are 6.8% and 5.3% of GDP, but gold is left out of the export figures." },
          { head: "Profits swing with prices", text: "DR Congo's ran from 2.5% to 28.8% of GDP across 2015\u201321. I use averages and ranges." },
          { head: "Two pass marks, no score", text: "Mining profits 3%+ of GDP and ores and metals 25%+ of exports, in every period." },
        ],
        alt: "Three notes. Gold doesn't count: mining profits in Mali and Burkina Faso are 6.8 and 5.3 percent of GDP, but gold is left out of the export figures. Profits swing with prices: DR Congo's ran from 2.5 to 28.8 percent of GDP. Two pass marks, no score: mining profits of 3 percent or more of GDP and ores and metals of 25 percent or more of exports.",
      },
    ],
    linkedin:
      "Which economies actually depend on mining?\n\n" +
      "I asked two simple questions of every country. Is mining a big share of what it sells to the world? And is mining a big share of its whole economy? Only six say yes to both, in every period I checked: Mongolia, DR Congo, Zambia, Papua New Guinea, Chile and Peru.\n\n" +
      "In those six, ores and metals are 29% to 77% of exports, and mining profits are at least 3% of GDP.\n\n" +
      "Two more, Mali and Burkina Faso, rely on mining just as heavily but miss the first test, because the World Bank's export figures leave out gold.\n\n" +
      "Mining profits swing with prices (DR Congo: 2.5% to 28.8% of GDP across 2015\u201321), so I use averages and ranges, not one year. The World Bank figures run to 2021 for profits and 2023 for exports.\n\n" +
      "My full analysis, with the rule, every near-miss and sources, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the rule, every near-miss and sources: {url}",
    hashtags: "#mining #resources #economics #developmenteconomics",
    x:
      "Which economies depend on mining? Two tests: is it a big share of exports, and of the whole economy? Six pass both: Mongolia, DR Congo, Zambia, Papua New Guinea, Chile, Peru.\n\n" +
      "Mali and Burkina Faso miss only because export figures leave out gold.\n\n" +
      "Sources below.",
    xReply: "Full report with the tests, every near-miss and sources: {url}\n\nData: World Bank Open Data (CC BY 4.0). Mining profits to 2021, exports to 2023.",
  },

  "peak-was-yesterday": {
    kicker: "Peak Was Yesterday",
    sourceLine: "Source: BGS World Mineral Statistics, 1970\u20132024. Three-year averages; \u201Cnow\u201D is 2022\u201324.",
    slides: [
      {
        type: "bars",
        title: "Asbestos and mercury lost most of their producers",
        subtitle: "Number of countries reporting output at each production peak and in 2022\u201324",
        fromLabel: "At peak",
        toLabel: "2022\u201324",
        fromColor: "#b44920",
        max: 25,
        unit: "",
        rows: [
          { label: "Asbestos", detail: "Peak 1978", from: 23, to: 4 },
          { label: "Mercury", detail: "Peak 1971", from: 20, to: 7 },
          { label: "Sillimanite", detail: "Peak 1989", from: 13, to: 5 },
        ],
        alt: "Countries reporting production at peak versus 2022\u201324: asbestos fell from 23 to 4, mercury from 20 to 7 and sillimanite from 13 to 5.",
      },
      {
        type: "bars",
        title: "World production now, against its own peak",
        fromLabel: "At peak",
        toLabel: "2022\u201324",
        max: 100,
        accent: "lost",
        rows: [
          { label: "Mercury", detail: "peak 1971", from: 100, to: 15 },
          { label: "Asbestos", detail: "peak 1978", from: 100, to: 26 },
          { label: "Sillimanite", detail: "peak 1989", from: 100, to: 53 },
          { label: "Antimony", detail: "peak 2013", from: 100, to: 60 },
          { label: "Diamond", detail: "peak 2006", from: 100, to: 66 },
        ],
        alt: "Bar chart of world production in 2022 to 2024 as a percentage of each mineral's peak, set to 100. Mercury 15, asbestos 26, sillimanite minerals 53, antimony 60, diamond 66.",
      },
      {
        type: "points",
        title: "How I kept it honest",
        points: [
          { head: "Three-year averages", text: "A single big year is usually a reporting quirk, so every figure is a three-year average." },
          { head: "Four dropped on purpose", text: "Cement, rare earths, mica and aggregates were left out: the data couldn't support a trend." },
          { head: "Not running out", text: "Past peak doesn't mean running out. Antimony, on US and EU critical lists, is at 60% of 2013." },
        ],
        alt: "Three notes. Three-year averages, because a single big year is usually a reporting quirk. Four minerals were left out because the data couldn't support a trend. Past peak doesn't mean running out.",
      },
    ],
    linkedin:
      "Copper, iron ore, gold, bauxite and lithium are at or near record output. Nine minerals peaked years ago.\n\n" +
      "Using 55 years of British Geological Survey data (1970\u20132024), I compared each mineral's world production today with its best year:\n\n" +
      "\u2022 Mercury: 15% of its 1971 peak\n\u2022 Asbestos: 26% of 1978\n\u2022 Sillimanite minerals: 53% of 1989\n\u2022 Antimony: 60% of 2013, and on the US and EU critical minerals lists\n\u2022 Diamond: 66% of 2006\n\n" +
      "Every figure is a three-year average, because a single big year is usually a reporting quirk. I left out four candidates (cement, rare earths, mica and aggregates) because the data couldn't support a trend.\n\n" +
      "Past peak doesn't mean running out. This is about production, not reserves.\n\n" +
      "My full analysis, with the method and sources, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the method and sources: {url}",
    hashtags: "#mining #criticalminerals #commodities #data",
    x:
      "Copper, iron ore and gold are at or near record output. But nine minerals have already peaked.\n\n" +
      "Mercury: 15% of its 1971 peak. Asbestos: 26% of 1978. Antimony (US and EU critical): 60% of 2013. Diamond: 66% of 2006.\n\n" +
      "55 years of BGS data, 3-year averages. Details below.",
    xReply: "Full report with the method, the nine minerals and what I excluded: {url}\n\nPast peak is not the same as running out.",
  },

  "reserve-report": {
    kicker: "Reserve Rich, Production Poor",
    sourceLine: "Source: USGS Mineral Commodity Summaries 2026; coal from U.S. EIA. 29 minerals ranked.",
    slides: [
      {
        type: "bars",
        title: "Australia\u2019s copper reserves stretch further",
        subtitle: "Reported reserves divided by estimated 2025 mine output, in years. Top three copper reserve holders shown.",
        max: 150,
        unit: "",
        sourceLine: "Source: USGS Mineral Commodity Summaries 2026. Reserves-to-production ratios are snapshots, not forecasts.",
        rows: [
          { label: "Chile", detail: "1st in reserves", to: 34 },
          { label: "Australia", detail: "2nd in reserves", to: 137 },
          { label: "Peru", detail: "3rd in reserves", to: 31.5 },
        ],
        alt: "Copper reserves divided by estimated 2025 mine output: Chile 34 years, Australia 137 years and Peru 31.5 years.",
      },
      {
        type: "stat",
        accent: "lost",
        big: "2nd → 8th",
        label: "Australia's copper rank: reserves, then mining",
        sub: "Nickel is the same: 2nd for reserves, 8th of 9 for mining.",
        alt: "Large text reading 2nd to 8th. Australia is 2nd in the world for copper reserves but 8th for copper mining. Nickel is the same: 2nd for reserves, 8th of 9 for mining.",
      },
      {
        type: "points",
        title: "How to read it",
        points: [
          { head: "Not a countdown", text: "Years of reserves is reserves divided by a year of mining. Reserves grow as exploration finds more." },
          { head: "Six not ranked", text: "Iron ore, bauxite and four others don't line up across sources. Australia leads iron ore mining." },
          { head: "Nickel needs care", text: "556 years uses an estimated 2025 output under half of 2024's. JORC-compliant reserves alone: 244 years." },
        ],
        alt: "Three notes. Not a countdown: years of reserves is reserves divided by a year of mining, and reserves grow as exploration finds more. Six minerals, including iron ore, are not ranked because their figures don't line up across sources. Nickel needs care: its 556 years rests on an estimated 2025 output.",
      },
    ],
    linkedin:
      "Australia has the world's biggest or second-biggest reserves of nine minerals. It leads the world in mining just one of them: lithium.\n\n" +
      "I ranked 29 minerals across 98 countries using US Geological Survey data, comparing what each country holds in the ground with what it mines each year.\n\n" +
      "Where Australia holds far more than it digs:\n\n" +
      "• Copper: 2nd for reserves, 8th of 14 for mining\n• Nickel: 2nd for reserves, 8th of 9 for mining\n• Cobalt: 2nd for reserves, 5th of 12 for mining\n• Tungsten: 2nd for reserves, 5th of 8 for mining\n\n" +
      "Two cautions. Six minerals aren't ranked because their figures don't line up across sources, and Australia leads iron ore and zirconium mining among them, so this covers the 29 ranked minerals only. And the nickel figure rests on an estimated 2025 output that is less than half of 2024's.\n\n" +
      "The full ranking, where you can look up any country and mineral, is on YouMine: link in the comments.",
    linkedinComment: "Full ranking, any country, any mineral, with the method and sources: {url}",
    hashtags: "#mining #criticalminerals #Australia #resources",
    x:
      "Australia has the world's biggest or second-biggest reserves of 9 minerals. It leads the world in mining only one: lithium.\n\n" +
      "Copper: 2nd for reserves, 8th for mining. Nickel: 2nd and 8th. Cobalt: 2nd and 5th.\n\n" +
      "USGS data, 29 minerals. Details below.",
    xReply: "Full ranking, any country, any mineral: {url}\n\nSix minerals, including iron ore, aren't ranked because their figures don't line up across sources.",
  },

  "energy-flip": {
    kicker: "The Energy Flip",
    sourceLine: "Source: U.S. EIA International Energy Statistics, 1990\u20132025. 178 countries, oil and gas.",
    slides: [
      {
        type: "bars",
        title: "The US and UK traded places on oil",
        subtitle: "Domestic oil output as a share of own demand. At 100%, a country produces as much as it uses.",
        fromLabel: "1999",
        toLabel: "2025 estimate",
        fromColor: "#b44920",
        max: 180,
        rows: [
          { label: "United States", from: 46, to: 114 },
          { label: "United Kingdom", from: 162, to: 54 },
        ],
        alt: "The United States produced 46% of its own oil demand in 1999 and an estimated 114% in 2025. The United Kingdom fell from 162% to an estimated 54%.",
      },
      {
        type: "stat",
        accent: "lost",
        big: "26 vs 12",
        label: "times a country slipped into relying on imports, against times one climbed out",
        sub: "Oil and gas, 178 countries, 1990\u20132025. Only crossings that stuck are counted.",
        alt: "Large text reading 26 versus 12. Twenty-six times a country slipped into relying on oil or gas imports for good, and twelve times one climbed out.",
      },
      {
        type: "points",
        title: "Three crossings",
        points: [
          { head: "China, oil, 1993", text: "An exporter until then. It has not covered its own demand since." },
          { head: "United Kingdom", text: "A net importer of oil since 2006 and of gas since 2004." },
          { head: "United States", text: "Went the other way: self-sufficient in gas from 2017 and in oil from 2022." },
        ],
        alt: "Three crossings. China, oil, 1993. The United Kingdom, a net importer of oil since 2006 and gas since 2004. The United States, which went the other way: gas in 2017 and oil in 2022.",
      },
    ],
    linkedin:
      "China was an oil exporter until 1993.\n\n" +
      "I checked 178 countries, oil and gas, from 1990 to 2025, and dated every time one switched for good between producing enough for itself and relying on imports.\n\n" +
      "26 times a country slipped into relying on imports. 12 times one climbed out.\n\n" +
      "\u2022 China: stopped covering its own oil demand in 1993\n\u2022 United Kingdom: net importer of oil since 2006 and gas since 2004\n\u2022 United States: the reverse, with gas in 2017 and oil in 2022\n\n" +
      "My full analysis, with the method, sources and every crossing, is on YouMine: link in the comments.",
    linkedinComment: "Full analysis, with the method, sources and every crossing: {url}",
    hashtags: "#energy #oilandgas #energysecurity #data",
    x:
      "China was an oil exporter until 1993.\n\n" +
      "I dated every time a country switched for good between producing enough oil or gas and relying on imports, 178 countries, 1990\u20132025. 26 slipped into imports. 12 climbed out.\n\n" +
      "Method and sources below.",
    xReply: "Full report with every crossing, the method and sources: {url}",
  },
};

const LEAD_STORIES = {
  "bauxite-to-aluminium": {
    title: "Guinea mines the ore. Refining happens elsewhere.",
    context: "Guinea’s share of world output in 2024",
    bars: [["Bauxite mining", 33], ["Alumina refining", 0.25]],
    unit: "%",
    max: 100,
  },
  "australia-qatar-gas": {
    title: "Australia nearly caught Qatar on gas",
    context: "Australia’s dry gas output as a share of Qatar’s, annual averages",
    bars: [["2013–15", 40], ["2022–24", 90]],
    unit: "%",
    max: 100,
  },
  "the-handover": {
    title: "China’s grip on antimony mining loosened",
    context: "China’s share of reported world mine output",
    bars: [["2002–04", 85], ["2022–24", 38]],
    unit: "%",
    max: 100,
  },
  "mine-dependent-six": {
    title: "The economies most tied to mining",
    context: "Ores and metals as a share of exports, 2021–23. Top three of the six that pass both tests.",
    bars: [["DR Congo", 77], ["Zambia", 75], ["Chile", 55]],
    unit: "%",
    max: 100,
  },
  "peak-was-yesterday": {
    title: "Mercury mining fell to 15% of its peak",
    context: "Reported world mine output, indexed to the 1971 peak",
    bars: [["1971 peak", 100], ["2022–24 average", 15]],
    unit: "%",
    max: 100,
  },
  "reserve-report": {
    title: "Australia’s mineral reserves outrank its output",
    context: "Of 29 minerals ranked, Australia led production in only one of the nine where it held top-two reserves.",
    bars: [["Top-two reserves", 9], ["Also first in mining", 1]],
    unit: "",
    max: 9,
  },
  "energy-flip": {
    title: "More countries fell into fuel import dependence",
    context: "Lasting oil or gas self-sufficiency crossings, 1990–2025",
    bars: [["Fell below own demand", 26], ["Rose above own demand", 12]],
    unit: "",
    max: 26,
  },
};

export function getKit(slug) {
  const kit = KITS[slug];
  const story = LEAD_STORIES[slug];
  if (!kit) return null;

  const values = story ? story.bars.map(([label, value]) => `${label}, ${value}${story.unit}`).join(". ") : "";
  const lead = story ? { ...story, type: "lead", alt: `${story.title}. ${story.context}. ${values}.` } : null;
  const updatedCopy = slug === "ai-mining-consultants" ? {
    linkedin:
      "Will AI mean miners hire fewer consultants? The first sign may be fewer graduate openings, not mass layoffs.\n\n" +
      "Mining already reports more AI use than the business average: 18% of mining businesses versus 12% overall in 2024–25. That measures adoption, not jobs. There is no robust public evidence that AI has reduced Australian mining-consultant hiring.\n\n" +
      "Meanwhile, BHP announced 300 Pilbara position redundancies amid iron-ore price and cost pressures. Further office cuts have been reported, but the additional number is undisclosed. These cuts are not attributed to AI.\n\n" +
      "If AI cuts study time by 40%, ten studies need to become about seventeen just to hold consulting days level. Most clients will not have seven extra projects ready.\n\n" +
      "Probably fewer external hours for routine briefs; possibly more work for specialists who stand behind big decisions. The key is how much of the saving comes back as a new brief.\n\n" +
      "I run YouMine, a free marketplace for resources companies and consultants. Full report, sources and interactive scenario: {url}",
    linkedinArticleTitle: "Will AI mean miners hire fewer consultants?",
    linkedinArticleSubtitle: "Graduate hiring may be the first signal. Recent cost-driven mining cuts are putting experienced people on the market, but they are not evidence of AI displacement.",
    linkedinArticleBody: [
      "Picture a study manager in West Perth. Next year they commission fifteen studies instead of ten, buy fewer consulting days, and pay a higher day rate. So has the need for consultants gone up or down?",
      "Hiring a consultant is yes or no. The need for consulting work isn’t. It’s spread across people, engagements, days, rates and spend, and they don’t all move the same way.",
      "Mining is already in the thick of it. The ABS found 18% of mining businesses used AI in 2024–25, against 12% of businesses overall. Early research suggests the first effects show up in hiring, not layoffs.",
      "THE FIRST SIGN: FEWER GRADUATES",
      "Say a consultancy wins another Goldfields scoping study. A year ago it might have hired a grad geologist. This year the team just absorbs it. Nobody’s made redundant, but one graduate misses out on their first job. We can’t show that’s happening across mining yet, but it’s plausible.",
      "Stanford’s Digital Economy Lab found US employment for 22–25-year-olds in highly AI-exposed jobs ran 19% below less-exposed peers, mostly because of slower hiring. That’s a gap between trends, not 19% of jobs lost. In Anthropic’s interviews with 58 US enterprise customers, about two-thirds said hiring had slowed and only two reported a role automated away. Neither is mining-specific.",
      "FASTER STUDIES CHANGE THE MATHS",
      "Say AI cuts the time a study takes by 40%. A miner that used to run ten studies would need about seventeen just to buy the same consulting days. Most won’t have that many projects ready to go, so unless the saving comes back as new work, outside hours drop.",
      "JUDGEMENT STAYS",
      "Data cleaning, tenement searches, benchmarking and report drafting are easier to automate. Orebody assumptions, geotech and met trade-offs, permitting, capital allocation and stakeholders still need specialists. Under JORC, a Competent Person must still give written consent to how their work is reported, though that person can be an employee.",
      "A LOT OF EXPERIENCE JUST HIT THE MARKET",
      "This year’s big cuts aren’t mainly about AI. In October BHP announced 300 positions redundant across its Pilbara iron-ore mines, pointing to iron ore down about 14% for the year and higher fuel and shipping costs. BHP said it would look at other employment opportunities for those affected. The four operations have a workforce of around 16,000 employees and contractors; 300 is about 1.9% by simple division, not a confirmed share of people who left.",
      "Mining Weekly’s report: https://www.miningweekly.com/article/bhp-cuts-300-workers-at-australian-iron-ore-mines-as-costs-rise-2026-10-14",
      "Bloomberg has since reported a WA iron-ore restructure expected to affect mostly office staff. The additional number has not been disclosed: https://www.steelOrbis.com/steel-news/latest-news/bhp-plans-restructuring-of-australian-iron-ore-operations-to-reduce-costs-1490495.htm",
      "Mining.com reported that up to 20% of Rio Tinto’s Perth white-collar roles could go. That is a reported upper bound, not a confirmed final redundancy count: https://www.mining.com/rio-tinto-boss-pushes-cost-cuts-with-jobs-in-focus/",
      "That’s a lot of principals, specialists and senior managers between jobs at once: people who know exactly how these projects run. If that’s you, now might be the time to throw your hat in as a freelancer, small consultancy or sole trader. A free YouMine profile is an easy place to start.",
      "WHAT TO WATCH",
      "More office cuts. BHP’s WA restructure and Rio’s Perth review could put more senior people on the market next year.",
      "Jobless numbers. If WA unemployment climbs while mining output holds up, companies may be doing more with fewer people. That alone would not prove AI is the cause.",
      "Graduate intakes. Smaller graduate programs at miners and consultancies would be the clearest early sign of AI at work.",
      "How studies are bought. Fixed-price briefs and fewer days per study would suggest miners are banking the time saved.",
      "The iron-ore price. If prices recover and hiring doesn’t, leaner teams may be the new normal.",
      "So, more consultants? Probably fewer hours for routine briefs. Possibly more commissions, and more work for the specialists who stand behind big decisions. What matters is how much of the saving comes back as a new brief.",
      "We have a stake in this: YouMine is a free marketplace for showcasing talent, digital tools and training, connecting resources companies with consultants and contractors. The figures come from studies with different methods, and the scenarios are illustrations.",
      "Read the full report, sources and interactive scenarios on YouMine: {url}",
    ].join("\n\n"),
    x:
      "Will AI mean miners hire fewer consultants? Maybe fewer hours per brief, before any mass layoffs.\n\n" +
      "A 40% cut in study time means ten studies need to become about seventeen just to hold consulting days level. Most clients won’t have seven extra projects ready.\n\n" +
      "Meanwhile, BHP announced 300 Pilbara position cuts amid cost pressures, not AI. Full context and sources below.",
  } : {};
  return { ...kit, ...updatedCopy, slides: [...(lead ? [lead] : []), ...kit.slides] };
}

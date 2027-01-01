const projects = [
  {
    id: "planning", label: "Mine planning", market: "mining",
    category: "mining-engineering-planning", specialty: "planning",
    tools: ["pip-voice-assistant-for-mine-design-software", "cognomine-com-practical-open-pit-mine-plans-in-minutes"],
    guide: ["mine-engineering-planning-consultants-australia", "Choosing a mine planner", "What to ask before commissioning a design or feasibility study."],
    jobTerms: /mine planning|mine design|mine planner/i,
  },
  {
    id: "exploration", label: "Exploration", market: "mining",
    category: "exploration-geology", specialty: "exploration",
    tools: ["radixplore-ai-mineral-exploration-intelligence", "fastgeo-ai-geological-logging-platform"],
    jobTerms: /exploration|geolog|geophys/i,
  },
  {
    id: "drilling", label: "Drill & blast", market: "mining",
    service: "mine-planning-drill-blast-engineering", specialty: "blast",
    tools: ["mithril-delvepath-directional-survey-calculator", "rock-it-field-operations-data-platform"],
    jobTerms: /drill|blast/i,
  },
  {
    id: "integrity", label: "Asset integrity", market: "oil_gas",
    category: "asset-integrity-maintenance-reliability", specialty: "asset",
    guide: ["asset-integrity-consultants-australia", "Choosing an integrity specialist", "Scope a pipeline inspection, corrosion study or reliability review."],
    jobTerms: /integrity|reliability|corrosion/i,
  },
  {
    id: "reservoir", label: "Reservoirs", market: "oil_gas",
    category: "subsurface-reservoir", specialty: "reservoir",
    guide: ["reservoir-engineering-consultants-australia", "Reservoir engineering", "Compare expertise in reserves, forecasts and simulation."],
    jobTerms: /reservoir|subsurface/i,
  },
  {
    id: "offshore", label: "Offshore", market: "oil_gas",
    category: "geotechnical-marine-civil", specialty: "offshore",
    guide: ["offshore-subsea-engineering-consultants-australia", "Offshore & subsea engineering", "Find support for marine installations and offshore projects."],
    jobTerms: /offshore|subsea|marine/i,
  },
];

export function homeProjects(market) {
  return projects.filter((p) => market === "both" || p.market === market);
}

export function matchesProject(job, project) {
  return Boolean(
    (project.service && job.service?.slug === project.service) ||
    (project.category && job.category?.slug === project.category) ||
    project.jobTerms.test(job.title)
  );
}

export function directoryPath(market, { service, category, q } = {}) {
  const params = new URLSearchParams({ market: market === "oil_gas" ? "oil-gas" : market });
  if (service) params.set("service", service);
  else if (category) params.set("category", category);
  else if (q?.trim()) params.set("q", q.trim());
  return "/consultants?" + params;
}

// Match words in any order and tolerate separators such as "drill and blast".
const normalise = (s) => String(s ?? "").normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu, "").replace(/\band\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function homeSearchIndex(market, categories, tools, consultants, shortcuts) {
  const rows = shortcuts.map(({ label, id }) => ({ title: label, type: "Project", project: id }));
  for (const group of categories) {
    const sector = group.market || market;
    const suffix = market === "both" ? (sector === "oil_gas" ? " · Oil & gas" : " · Mining") : "";
    rows.push({ title: group.name, type: "Category" + suffix, href: directoryPath(sector, { category: group.slug }) });
    for (const service of group.services) {
      rows.push({ title: service.name, type: "Service" + suffix, href: directoryPath(sector, { service: service.slug }) });
    }
  }
  for (const tool of tools) rows.push({ title: tool.title, type: "Vault", href: "/vault/" + tool.id, keywords: tool.category });
  for (const person of consultants) rows.push({ title: person.display_name, type: "Consultant", href: person.path, keywords: person.headline });
  return rows.filter((row) => row.title?.trim()).map((row) => ({
    ...row, term: normalise(row.title), extra: normalise(row.keywords),
  }));
}

export function findHomeMatches(index, query) {
  const term = normalise(query);
  if (!term) return [];
  const words = term.split(" ");
  const ranked = [];
  for (const row of index) {
    const rank = row.term === term ? 0 : row.term.startsWith(term) ? 1
      : words.every((word) => row.term.includes(word)) ? 2
      : words.every((word) => (row.term + " " + row.extra).includes(word)) ? 3 : -1;
    if (rank >= 0) ranked.push({ row, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank).slice(0, 5).map(({ row }) => row);
}

export function submitHomeSearch(choices, selected, visible, query) {
  if (visible && selected >= 0) return choices[selected];
  const exact = normalise(query);
  if (visible && exact) return choices.find((row) => row.term === exact);
  return undefined;
}

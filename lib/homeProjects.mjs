// Short names for the six chips. The picker and directory always use the full
// database names. Tool slugs connect specific apps to their industry use cases.
const projects = [
  {
    id: "planning", label: "Mine planning", market: "mining",
    category: "mining-engineering-planning", specialty: /mine plan|mine design|scheduling/i,
    vault: ["mine_planning"],
    tools: ["pip-voice-assistant-for-mine-design-software", "cognomine-com-practical-open-pit-mine-plans-in-minutes"],
    guide: ["mine-engineering-planning-consultants-australia", "Choosing a mine planner", "What to ask before commissioning a design or feasibility study."],
    jobTerms: /mine planning|mine design|mine planner/i,
  },
  {
    id: "exploration", label: "Exploration", market: "mining",
    category: "exploration-geology", specialty: /explor|geolog|geophys/i,
    vault: ["geology", "gis_spatial"],
    tools: ["radixplore-ai-mineral-exploration-intelligence", "fastgeo-ai-geological-logging-platform", "nextmaps", "geologize-practical-geocommunication-training-bundle"],
    jobTerms: /exploration|geolog|geophys/i,
  },
  {
    id: "drilling", label: "Drilling", market: "mining",
    category: "drilling-earthworks", specialty: /drill|earthwork|borehole/i,
    vault: ["drill_blast"],
    tools: ["mithril-delvepath-directional-survey-calculator", "rock-it-field-operations-data-platform", "coretrack-digital-core-tracking-platform"],
    jobTerms: /drill|earthwork/i,
  },
  {
    id: "safety", label: "Mine safety", market: "mining",
    category: "environmental-safety", specialty: /safety|environment|hse|water/i,
    vault: ["hse"], guide: ["mining-safety-consultants-australia", "Choosing a safety consultant", "Find support for mine safety, risk assessments and compliance."],
  },
  {
    id: "processing", label: "Processing", market: "mining",
    category: "processing-metallurgy", specialty: /process|metallurg|comminution/i, vault: ["processing"],
  },
  {
    id: "contract", label: "Contract mining", market: "mining",
    category: "contract-mining-civil-works", specialty: /contract mining|haul|civil/i,
    tools: ["fms-live-open-pit-fleet-management-platform", "minemage-short-interval-control-platform", "workmine-connected-mine-operations-platform"],
  },
  {
    id: "community", label: "Community", market: "mining",
    category: "indigenous-community", specialty: /indigenous|community|heritage|native title/i,
    tools: ["geologize-practical-geocommunication-training-bundle"],
  },
  {
    id: "finance", label: "Finance", market: "mining",
    category: "finance-project-services", specialty: /financ|investment|cost|project controls/i,
    tools: ["market-assay"],
  },
  {
    id: "data", label: "Data & tech", market: "mining",
    category: "data-technology", specialty: /software|digital|analytics|technology|data/i,
    vault: ["scripts_automation", "dashboards", "gis_spatial"],
    tools: ["eigenform-recursive-ai-discovery-platform", "smartmine-x-intelligent-mining-operating-system", "nextmaps"],
  },
  {
    id: "integrity", label: "Asset integrity", market: "oil_gas",
    category: "asset-integrity-maintenance-reliability", specialty: /asset|reliability|corrosion/i,
    vault: ["maintenance"], tools: ["smp-365-safety-management-platform"],
    guide: ["asset-integrity-consultants-australia", "Choosing an integrity specialist", "Scope a pipeline inspection, corrosion study or reliability review."],
    jobTerms: /integrity|reliability|corrosion/i,
  },
  {
    id: "reservoir", label: "Reservoirs", market: "oil_gas",
    category: "subsurface-reservoir", specialty: /reservoir|subsurface|petrophys/i,
    tools: ["mithril-delvepath-directional-survey-calculator"],
    guide: ["reservoir-engineering-consultants-australia", "Reservoir engineering", "Compare expertise in reserves, forecasts and simulation."],
    jobTerms: /reservoir|subsurface/i,
  },
  {
    id: "offshore", label: "Offshore", market: "oil_gas",
    category: "geotechnical-marine-civil", specialty: /offshore|subsea|marine|geotechnical/i,
    guide: ["offshore-subsea-engineering-consultants-australia", "Offshore & subsea engineering", "Find support for marine installations and offshore projects."],
    jobTerms: /offshore|subsea|marine/i,
  },
  {
    id: "wells", label: "Wells", market: "oil_gas",
    category: "drilling-wells-field-execution", specialty: /well|drill|rig site/i, vault: ["drill_blast"],
  },
  {
    id: "development", label: "Field planning", market: "oil_gas",
    category: "field-development-planning", specialty: /field development|feasibility|engineering/i,
    tools: ["mithril-delvepath-directional-survey-calculator"],
  },
  {
    id: "facilities", label: "Production", market: "oil_gas",
    category: "production-facilities", specialty: /production|facilit|commissioning/i, vault: ["processing"],
  },
  {
    id: "automation", label: "Automation", market: "oil_gas",
    category: "digital-automation-operational-technology", specialty: /digital|automat|scada/i,
    vault: ["scripts_automation", "dashboards"],
  },
  {
    id: "regulatory", label: "HSE", market: "oil_gas",
    category: "environment-safety-regulatory", specialty: /environment|safety|regulatory|hse/i, vault: ["hse"],
  },
  {
    id: "commercial", label: "Commercial", market: "oil_gas",
    category: "commercial-project-stakeholder-services", specialty: /commercial|stakeholder|procurement|project/i,
    tools: ["geologize-practical-geocommunication-training-bundle"],
  },
];

export function homeProjects(market, categories) {
  const relevant = row => market === "both" || row.market === market;
  if (!categories?.length) return projects.filter(relevant);
  return categories.filter(relevant).map(group => {
    const project = projects.find(p => p.market === group.market && p.category === group.slug);
    return {
      id: group.market + ":" + group.slug, label: group.name, category: group.slug, market: group.market,
      ...project, name: group.name, categoryId: group.id,
    };
  });
}

export function matchesProject(job, project) {
  if (job.category?.market && job.category.market !== project.market) return false;
  if (job.category?.slug) return job.category.slug === project.category;
  return Boolean(project.jobTerms?.test(job.title) || project.specialty?.test(job.title));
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

export function homeSearchIndex(market, categories, tools, consultants, shortcuts, community) {
  const rows = shortcuts.map(({ label, id }) => ({ title: label, type: "Project", project: id }));
  for (const group of categories) {
    const sector = group.market || market;
    const suffix = market === "both" ? (sector === "oil_gas" ? " · Oil & gas" : " · Mining") : "";
    rows.push({ title: group.name, type: "Category" + suffix, href: directoryPath(sector, { category: group.slug }) });
    for (const service of group.services) {
      rows.push({ title: service.name, type: "Service" + suffix, href: directoryPath(sector, { service: service.slug }) });
    }
  }
  for (const tool of tools) rows.push({
    title: tool.title, type: "Vault", href: "/vault/" + tool.id,
    keywords: [tool.category, tool.topic, tool.format].filter(Boolean).join(" "), summary: tool.summary,
  });
  for (const person of consultants) rows.push({ title: person.display_name, type: "Consultant", href: person.path, keywords: person.headline });
  if (community) {
    const links = [
      { title: "Jobs", type: "Jobs board", href: "/jobs", keywords: "work contracts careers hiring vacancies post a job" },
      { title: "Talent Hub", type: "Candidate profiles", href: "/talenthub", keywords: "candidates people hiring hire recruitment find talent worker alias resume CV" },
      { title: "Events & training", type: "Calendar", href: "/whats-on", keywords: "courses workshops conferences networking what's on" },
      { title: "YouMine Intelligence", type: "Reports", href: "/intelligence", keywords: "charts research analysis data" },
      { title: "The Vault", type: "Tools", href: "/vault", keywords: "digital tools apps maps calculators" },
      { title: "Consultants", type: "Directory", href: directoryPath(market), keywords: "specialists expertise" },
    ];
    for (const job of community.jobs || []) links.push({
      title: job.title, href: "/jobs/" + job.id, type: "Job", keywords: ["jobs", job.company, job.location].join(" "),
    });
    for (const date of community.dates || []) links.push({
      title: date.title, href: date.href, type: date.type, keywords: "events " + date.detail,
    });
    for (const link of links) rows.push({ ...link, community: true, keywords: link.type + " " + link.keywords });
  }
  return rows.filter((row) => row.title?.trim()).map((row) => ({
    ...row, term: normalise(row.title), extra: normalise(row.keywords), summary: normalise(row.summary),
  }));
}

function rankedMatches(index, query) {
  const term = normalise(query);
  if (!term) return [];
  const words = term.split(" ");
  const ranked = [];
  for (const row of index) {
    const rank = row.term === term ? 0 : row.term.startsWith(term) ? 1
      : words.every((word) => row.term.includes(word)) ? 2
      : words.every((word) => (row.term + " " + row.extra).includes(word)) ? 3
      : row.summary && words.every((word) => (row.term + " " + row.extra + " " + row.summary).includes(word)) ? 4 : -1;
    if (rank >= 0) ranked.push({ row, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ row }) => row);
}

export function homeSearchResults(index, query, market) {
  const term = query.trim();
  if (!term) return { suggestions: [], groups: [] };
  const matches = rankedMatches(index, term);
  const groups = [
    {
      title: "Search the Vault", type: "Tools", href: "/vault/resources?q=" + encodeURIComponent(term),
      rows: matches.filter(row => row.type === "Vault").slice(0, 3),
    },
    {
      title: "Search consultants", type: "Directory", href: directoryPath(market, { q: term }),
      rows: matches.filter(row => !row.project && !row.community && row.type !== "Vault").slice(0, 3),
    },
  ];

  const related = matches.filter(row => row.community).slice(0, 4);
  // Reserve a place for the strongest match from each source, retaining relevance order.
  const included = new Set(groups.flatMap(group => group.rows.slice(0, 1)));
  if (related.length) included.add(related[0]);
  for (const row of matches) {
    if (included.size === 5) break;
    included.add(row);
  }
  return { suggestions: matches.filter(row => included.has(row)), groups, related };
}

export function submitHomeSearch(choices, selected, visible, query) {
  if (visible && selected >= 0) return choices[selected];
  const exact = normalise(query);
  if (visible && exact) return choices.find((row) => row.term === exact);
  return undefined;
}

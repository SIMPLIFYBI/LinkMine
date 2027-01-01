import { directoryPath, homeProjects, matchesProject } from "./homeProjects.mjs";
import { selectWeeklyItems } from "./homeWeeklyRotation.mjs";

// Saturating the counts prevents a large directory from crowding out smaller
// categories that also have useful tools or a current opening.
export function categoryWeight({ consultants, tools, jobs }) {
  return (consultants && tools ? 6 : 0)
    + Math.log2(1 + consultants) + 2 * Math.log2(1 + tools) + 2 * Math.log2(1 + jobs);
}

function rotateMarket(rows, count, week) {
  if (!count) return [];
  const ranked = [...rows].sort((a, b) => categoryWeight(b) - categoryWeight(a) || a.id.localeCompare(b.id));
  // Rotate the lead among the strongest categories. Reserve the last two
  // places (one per market in combined mode) for the rest of the catalogue.
  const headSize = Math.min(ranked.length, Math.ceil(count * 2 / 3));
  const lead = selectWeeklyItems(ranked.slice(0, headSize), week, headSize);
  const more = selectWeeklyItems(ranked.slice(headSize), week, count - headSize);
  return [...lead, ...more];
}

export function featuredCategories(rows, week) {
  const available = rows.filter(row => row.consultants || row.tools || row.jobs);
  const mining = available.filter(row => row.market === "mining");
  const energy = available.filter(row => row.market === "oil_gas");
  const first = Math.min(mining.length, Math.max(3, 6 - energy.length));
  const second = Math.min(energy.length, 6 - first);
  const featured = [...rotateMarket(mining, first, week), ...rotateMarket(energy, second, week)];
  // Only fill empty places with unpopulated categories if the market is sparse.
  return [...featured, ...rows.filter(row => !available.includes(row))].slice(0, 6);
}

export function visibleCategories(featured, chosen) {
  if (!chosen || featured.some(item => item.id === chosen.id)) return featured;
  const next = [...featured];
  const position = next.findLastIndex(row => row.market === chosen.market);
  next[position >= 0 ? position : Math.max(0, next.length - 1)] = chosen;
  return next;
}

function projectCards(project, consultants, tools, week) {
  const strong = consultants.filter(person =>
    project.specialty?.test([person.display_name, person.headline].join(" "))
  );
  const shortlist = strong.length ? strong : consultants;
  const specialists = selectWeeklyItems(shortlist, week, 3).map(person => ({
    title: person.display_name, detail: person.headline || person.location,
    logo: person.logoUrl, type: "Consultant", href: person.path,
  }));
  const picks = selectWeeklyItems(tools, week, 2).map(tool => ({
    title: tool.title, detail: tool.summary?.slice(0, 180), type: "Vault tool", href: "/vault/" + tool.id,
  }));
  const [slug, title, detail] = project.guide || [];
  const guide = slug && { title, detail, type: "Hiring guide", href: "/landing/" + slug };
  const cards = [picks[0], specialists[0], guide, specialists[1], picks[1], specialists[2]].filter(Boolean);
  if (!cards.length) {
    cards.push({
      title: "Find related specialists", type: "Directory", href: directoryPath(project.market),
      detail: "No featured listings in this category yet. Explore other services in this market.",
    });
  }
  return cards.slice(0, 3);
}

export function buildHomeCategories({ market, directory, people, tools, jobs, week }) {
  const rows = homeProjects(market, directory).map(project => {
    const consultants = people.filter(person => person.categories.includes(project.categoryId));
    const resources = tools.filter(tool => tool.markets.includes(project.market) &&
      (project.tools?.includes(tool.slug) || project.vault?.includes(tool.categorySlug))
    );
    const openings = jobs.filter(job => matchesProject(job, project));
    return {
      id: project.id, label: project.label, name: project.name || project.label, market: project.market,
      href: directoryPath(project.market, project),
      consultants: consultants.length, tools: resources.length, jobs: openings.length,
      cards: projectCards(project, consultants, resources, week),
      job: openings.length ? { title: openings[0].title, href: "/jobs/" + openings[0].id } : null,
    };
  });
  const featured = featuredCategories(rows, week);
  return [...featured, ...rows.filter(row => !featured.includes(row))];
}

function normalise(value) {
  return String(value || "").normalize("NFKD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function filterTalent(workers, query, location) {
  const terms = normalise(query).split(" ").filter((term) => term && term !== "and");
  return workers.filter((worker) => {
    if (location && worker.location !== location) return false;
    if (!terms.length) return true;
    const text = normalise([
      worker.displayName, worker.headline, worker.location, worker.bioPreview,
      ...worker.roles.map((role) => role.name),
      ...worker.experiences.flatMap((job) => [job.roleTitle, job.company, job.description]),
    ].join(" "));
    return terms.every((term) => text.includes(term));
  });
}

// Keep members newest-first. Mix the first examples so a batch of
// nearly identical aliases doesn't fill the first screen.
export function orderTalent(workers) {
  const members = [];
  const firstExamples = [];
  const moreExamples = [];
  const summaries = [];
  const descriptors = new Set();
  for (const worker of workers) {
    if (!worker.isExample) members.push(worker);
    else if (!worker.experiences.length) summaries.push(worker);
    else if (worker.aliasAnimal && !descriptors.has(worker.aliasDescriptor)) {
      firstExamples.push(worker);
      descriptors.add(worker.aliasDescriptor);
    } else moreExamples.push(worker);
  }
  return [...members, ...firstExamples, ...moreExamples, ...summaries];
}

// Directory entries use public IDs; the preview carries the profile's public ID.
export function updateDirectory(workers, profile, preview) {
  const publicId = preview?.id ?? profile.publicId;
  const remaining = publicId ? workers.filter((worker) => worker.id !== publicId) : workers;
  if (!profile.id || !preview?.id || profile.visibility !== "public" || profile.status !== "approved") {
    return remaining;
  }
  return orderTalent([preview, ...remaining]);
}

export function formatAvailability(availableNow, availableFrom) {
  if (availableNow) {
    return { tone: "now", label: "Available now" };
  }

  // Public profiles show the month only, never the exact day.
  if (availableFrom) {
    return {
      tone: "later",
      label: `Available from ${new Intl.DateTimeFormat("en-AU", {
        timeZone: "UTC",
        month: "short",
        year: "numeric",
      }).format(new Date(availableFrom))}`,
    };
  }

  return null;
}

// Whole months between two YYYY-MM-DD dates. Matches public.talent_hub_months_between().
export function monthsBetween(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const start = new Date(String(startDate).slice(0, 10) + "T00:00:00Z");
  const end = new Date(String(endDate).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

// Public profiles show a rounded length of time instead of employers and dates:
// "Under 1 yr", "3 yrs", "Current · 2 yrs", "Current role".
export function formatExperienceLength(durationMonths, isCurrent) {
  const months = Number.isFinite(Number(durationMonths)) && durationMonths !== null ? Number(durationMonths) : null;
  let length = null;
  if (months !== null) {
    const years = Math.floor(months / 12);
    length = years < 1 ? "Under 1 yr" : `${years} yr${years === 1 ? "" : "s"}`;
  }
  if (isCurrent) return length ? `Current · ${length}` : "Current role";
  return length;
}

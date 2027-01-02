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

export function updateDirectory(workers, profile, preview) {
  const remaining = workers.filter((worker) => worker.id !== profile.id);
  if (!profile.id || profile.visibility !== "public" || profile.status !== "approved") {
    return remaining;
  }
  return orderTalent([preview, ...remaining]);
}

export function formatAvailability(availableNow, availableFrom) {
  if (availableNow) {
    return { tone: "now", label: "Available now" };
  }

  if (availableFrom) {
    return {
      tone: "later",
      label: `Available from ${new Intl.DateTimeFormat("en-AU", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(availableFrom))}`,
    };
  }

  return null;
}

export function formatExperienceWindow(startDate, endDate, isCurrent) {
  if (!startDate && !endDate && !isCurrent) return null;

  const formatter = new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  });

  const start = startDate ? formatter.format(new Date(startDate)) : null;
  const end = isCurrent ? "Now" : endDate ? formatter.format(new Date(endDate)) : null;

  if (start && end) return `${start} - ${end}`;
  return start || end;
}

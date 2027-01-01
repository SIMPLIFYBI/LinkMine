// Editorial labels fill gaps on Home only. A category assigned in the Vault wins.
const topics = {
  "pip-voice-assistant-for-mine-design-software": "Mine planning",
  "cognomine-com-practical-open-pit-mine-plans-in-minutes": "Mine planning",
  "fastgeo-ai-geological-logging-platform": "Geology",
  "smartmine-x-intelligent-mining-operating-system": "Mine operations",
  "fms-live-open-pit-fleet-management-platform": "Fleet management",
  "eigenform-recursive-ai-discovery-platform": "Data & technology",
  "coretrack-digital-core-tracking-platform": "Geology",
  "rock-it-field-operations-data-platform": "Field operations",
  "connected-mine-real-time-operations-dashboard": "Mine operations",
  "workmine-connected-mine-operations-platform": "Mine operations",
  "geologize-practical-geocommunication-training-bundle": "Training",
  "minemage-short-interval-control-platform": "Mine operations",
  "smp-365-safety-management-platform": "Health & safety",
  "radixplore-ai-mineral-exploration-intelligence": "Exploration",
  "mithril-delvepath-directional-survey-calculator": "Drilling",
  "ge-sigma-integrated-geosciences-services": "Exploration",
  "nextmaps": "Mapping",
  "market-assay": "Market analysis",
};

export const CROSS_MARKET_TOOL_SLUGS = [
  "nextmaps",
  "smp-365-safety-management-platform",
  "geologize-practical-geocommunication-training-bundle",
  "mithril-delvepath-directional-survey-calculator",
];

export function toolTopic(slug) {
  return Object.hasOwn(topics, slug) ? topics[slug] : "";
}

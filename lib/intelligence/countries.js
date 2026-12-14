// Display names for World Bank style country names. Mirrors published.short_country() in the database.
const SHORT = {
  "Congo, Dem. Rep.": "DR Congo",
  "Congo, Rep.": "Republic of the Congo",
  "Korea, Rep.": "South Korea",
  "Korea, Dem. People's Rep.": "North Korea",
  "Iran, Islamic Rep.": "Iran",
  "Russian Federation": "Russia",
  "Viet Nam": "Vietnam",
  "Lao PDR": "Laos",
  "Egypt, Arab Rep.": "Egypt",
  "Venezuela, RB": "Venezuela",
  "Yemen, Rep.": "Yemen",
  "Syrian Arab Republic": "Syria",
  "Kyrgyz Republic": "Kyrgyzstan",
  "Slovak Republic": "Slovakia",
  "Brunei Darussalam": "Brunei",
  "Cote d'Ivoire": "Côte d'Ivoire",
  "Bahamas, The": "Bahamas",
  "Gambia, The": "Gambia",
  "Hong Kong SAR, China": "Hong Kong",
  "Macao SAR, China": "Macao",
  "Micronesia, Fed. Sts.": "Micronesia",
  "Somalia, Fed. Rep.": "Somalia",
};

export const shortCountry = (name) => SHORT[name] || name;

/**
 * "Winter 2025". In the academic year "2025-2026", Winter is 2025 and Spring
 * and Summer are 2026; a term is never shown with the year range.
 */
const termName = ({ season, academicYear }) => {
  const [first, second = first] = academicYear.split("-");
  const year = season === "WINTER" ? first : second;
  return `${season.charAt(0)}${season.slice(1).toLowerCase()} ${year}`;
};

module.exports = termName;

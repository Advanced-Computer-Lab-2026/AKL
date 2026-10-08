import type { ScheduleTemplate } from "./types";

export interface TemplateFilters {
  major: string;
  semester: string;
  status: string;
}

export const EMPTY_TEMPLATE_FILTERS: TemplateFilters = {
  major: "",
  semester: "",
  status: "",
};

/**
 * Templates matching the search (every word must appear in e.g. "CS semester 3
 * group 2 published") and the filters (all of them, AND).
 */
export function filterTemplates(
  templates: readonly ScheduleTemplate[],
  searchTerm: string,
  filters: TemplateFilters,
) {
  const words = searchTerm.toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return templates.filter((template) => {
    const text =
      `${template.major} semester ${template.semester} group ${template.groupNumber} ${template.publicationStatus}`.toLocaleLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (!filters.major || template.major === filters.major) &&
      (!filters.semester || template.semester === Number(filters.semester)) &&
      (!filters.status || template.publicationStatus === filters.status)
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveTemplateFilters(
  searchTerm: string,
  filters: TemplateFilters,
) {
  return (
    Object.values(filters).filter(Boolean).length + (searchTerm.trim() ? 1 : 0)
  );
}

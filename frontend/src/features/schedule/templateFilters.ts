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
 * group 2 published") and the filters (all of them, AND). A template's major,
 * semester and group come from its group schedule.
 */
export function filterTemplates(
  templates: readonly ScheduleTemplate[],
  searchTerm: string,
  filters: TemplateFilters,
) {
  const words = searchTerm.toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return templates.filter((template) => {
    const group = template.group;
    const text =
      `${group?.major ?? ""} semester ${group?.semester ?? ""} group ${group?.groupNumber ?? ""} ${template.templateIdentifier} ${template.publicationStatus}`.toLocaleLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (!filters.major || group?.major === filters.major) &&
      (!filters.semester || group?.semester === Number(filters.semester)) &&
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

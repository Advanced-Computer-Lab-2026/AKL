import type { ScheduleTemplate } from "./types";

export interface TemplateFilters {
  major: string[];
  semester: string[];
  status: string[];
}

export const EMPTY_TEMPLATE_FILTERS: TemplateFilters = {
  major: [],
  semester: [],
  status: [],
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
      (filters.major.length === 0 || (group?.major && filters.major.includes(group.major))) &&
      (filters.semester.length === 0 || (group?.semester && filters.semester.includes(String(group.semester)))) &&
      (filters.status.length === 0 || filters.status.includes(template.publicationStatus))
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveTemplateFilters(
  searchTerm: string,
  filters: TemplateFilters,
) {
  let count = 0;
  if (searchTerm.trim()) count += 1;
  count += filters.major.length;
  count += filters.semester.length;
  count += filters.status.length;
  return count;
}

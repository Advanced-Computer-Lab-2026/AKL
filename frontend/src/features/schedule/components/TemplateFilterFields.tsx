import { SelectField } from "@/components/SelectField";

import type { TemplateFilters } from "../templateFilters";
import type { ScheduleTemplate } from "../types";

interface TemplateFilterFieldsProps {
  /** Every template, so the dropdowns offer only what exists. */
  templates: readonly ScheduleTemplate[];
  value: TemplateFilters;
  onChange: (changes: Partial<TemplateFilters>) => void;
}

const STATUS_LABEL = { PUBLISHED: "Published", UNPUBLISHED: "Unpublished" };

/** The templates list's filter dropdowns, shown in the shared filter panel. */
export function TemplateFilterFields({
  templates,
  value,
  onChange,
}: TemplateFilterFieldsProps) {
  const majors = [
    ...new Set(
      templates.flatMap((template) =>
        template.group ? [template.group.major] : [],
      ),
    ),
  ].sort();
  const semesters = [
    ...new Set(
      templates.flatMap((template) =>
        template.group ? [template.group.semester] : [],
      ),
    ),
  ].sort((a, b) => a - b);

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <SelectField
        id="templates-major"
        label="Major"
        value={value.major}
        onChange={(event) => onChange({ major: event.target.value })}
      >
        <option value="">All majors</option>
        {majors.map((major) => (
          <option key={major} value={major}>
            {major}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="templates-semester"
        label="Semester"
        value={value.semester}
        onChange={(event) => onChange({ semester: event.target.value })}
      >
        <option value="">All semesters</option>
        {semesters.map((semester) => (
          <option key={semester} value={semester}>
            {semester}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="templates-status"
        label="Status"
        value={value.status}
        onChange={(event) => onChange({ status: event.target.value })}
      >
        <option value="">All statuses</option>
        {Object.entries(STATUS_LABEL).map(([status, label]) => (
          <option key={status} value={status}>
            {label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

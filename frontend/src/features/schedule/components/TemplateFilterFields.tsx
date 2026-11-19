import { MultiSelectField } from "@/components/MultiSelectField";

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
      <MultiSelectField
        id="templates-major"
        label="Major"
        value={value.major}
        placeholder="All majors"
        options={majors.map((major) => ({
          value: major,
          label: major,
        }))}
        onChange={(val) => onChange({ major: val })}
      />
      <MultiSelectField
        id="templates-semester"
        label="Semester"
        value={value.semester}
        placeholder="All semesters"
        options={semesters.map((semester) => ({
          value: String(semester),
          label: `Semester ${semester}`,
        }))}
        onChange={(val) => onChange({ semester: val })}
      />
      <MultiSelectField
        id="templates-status"
        label="Status"
        value={value.status}
        placeholder="All statuses"
        options={Object.entries(STATUS_LABEL).map(([status, label]) => ({
          value: status,
          label,
        }))}
        onChange={(val) => onChange({ status: val })}
      />
    </div>
  );
}

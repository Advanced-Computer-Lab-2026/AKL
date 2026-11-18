import { DateRangeField } from "@/components/DateRangeField";
import { SelectField } from "@/components/SelectField";

import type { SlotChangeFilters } from "../filters";
import { STATUS_LABEL, STATUS_OPTIONS } from "../labels";
import type { SlotChangeListMeta } from "../types";

type DropdownField = "status" | "course" | "advisor";

interface SlotChangeFilterFieldsProps {
  values: SlotChangeFilters;
  /** Dropdown contents from the server; null until the first load finishes. */
  options: SlotChangeListMeta["options"] | null;
  onChange: (field: DropdownField, value: string) => void;
  onDatesChange: (range: { from: string; to: string }) => void;
}

/** The slot-change list's filters: status, course, advisor (Coordinator only) and submission date. */
export function SlotChangeFilterFields({
  values,
  options,
  onChange,
  onDatesChange,
}: SlotChangeFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
      <SelectField
        id="filter-status"
        label="Status"
        value={values.status}
        onChange={(event) => onChange("status", event.target.value)}
      >
        <option value="">Any status</option>
        {STATUS_OPTIONS.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABEL[status]}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-course"
        label="Course"
        value={values.course}
        onChange={(event) => onChange("course", event.target.value)}
      >
        <option value="">All courses</option>
        {options?.courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.code} · {course.name}
          </option>
        ))}
      </SelectField>

      {options?.advisors && (
        <SelectField
          id="filter-advisor"
          label="Advisor"
          value={values.advisor}
          onChange={(event) => onChange("advisor", event.target.value)}
        >
          <option value="">All advisors</option>
          {options.advisors.map((advisor) => (
            <option key={advisor.id} value={advisor.id}>
              {advisor.fullName}
              {advisor.isRemoved ? " (removed)" : ""}
            </option>
          ))}
        </SelectField>
      )}

      <DateRangeField
        id="filter-submitted"
        label="Submission date"
        from={values.from}
        to={values.to}
        onChange={onDatesChange}
      />
    </div>
  );
}

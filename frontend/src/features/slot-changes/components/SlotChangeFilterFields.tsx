import { DateRangeField } from "@/components/DateRangeField";
import { MultiSelectField } from "@/components/MultiSelectField";

import type { SlotChangeFilters } from "../filters";
import { STATUS_LABEL, STATUS_OPTIONS } from "../labels";
import type { SlotChangeListMeta } from "../types";

type DropdownField = "status" | "course" | "advisor";

interface SlotChangeFilterFieldsProps {
  values: SlotChangeFilters;
  /** Dropdown contents from the server; null until the first load finishes. */
  options: SlotChangeListMeta["options"] | null;
  onChange: (field: DropdownField, value: string[]) => void;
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
      <MultiSelectField
        id="filter-status"
        label="Status"
        value={values.status}
        placeholder="Any status"
        options={STATUS_OPTIONS.map((status) => ({
          value: status,
          label: STATUS_LABEL[status],
        }))}
        onChange={(val) => onChange("status", val)}
      />

      <MultiSelectField
        id="filter-course"
        label="Course"
        value={values.course}
        placeholder="All courses"
        options={(options?.courses ?? []).map((course) => ({
          value: course.id,
          label: `${course.code} · ${course.name}`,
        }))}
        onChange={(val) => onChange("course", val)}
      />

      {options?.advisors && (
        <MultiSelectField
          id="filter-advisor"
          label="Advisor"
          value={values.advisor}
          placeholder="All advisors"
          options={options.advisors.map((advisor) => ({
            value: advisor.id,
            label: advisor.fullName + (advisor.isRemoved ? " (removed)" : ""),
          }))}
          onChange={(val) => onChange("advisor", val)}
        />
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

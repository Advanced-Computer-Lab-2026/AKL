import { MultiSelectField } from "@/components/MultiSelectField";
import { SelectField } from "@/components/SelectField";
import {
  MAJOR_LABEL,
  MAJORS,
  SEASON_LABEL,
  SEASONS,
  type Major,
  type Season,
} from "@/lib/academic-enums";

import {
  AVAILABILITIES,
  AVAILABILITY_LABEL,
  COURSE_TYPE_LABEL,
  COURSE_TYPES,
  SEMESTERS,
} from "../labels";
import type { Availability, CourseFilters, CourseType } from "../types";

interface CourseFilterFieldsProps {
  filters: CourseFilters;
  onChange: (changes: Partial<CourseFilters>) => void;
}

/** The catalogue's filter dropdowns, shown in the shared filter panel. */
export function CourseFilterFields({
  filters,
  onChange,
}: CourseFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <MultiSelectField
        id="catalogue-major"
        label="Major"
        placeholder="All majors"
        value={filters.major}
        options={MAJORS.map((major) => ({
          value: major,
          label: MAJOR_LABEL[major],
        }))}
        onChange={(values) => onChange({ major: values as Major[] })}
      />
      <MultiSelectField
        id="catalogue-semester"
        label="Semester"
        placeholder="All semesters"
        value={filters.semester}
        options={SEMESTERS.map((semester) => ({
          value: String(semester),
          label: `Semester ${semester}`,
        }))}
        onChange={(values) => onChange({ semester: values })}
      />
      <MultiSelectField
        id="catalogue-type"
        label="Type"
        placeholder="All types"
        value={filters.courseType}
        options={COURSE_TYPES.map((type) => ({
          value: type,
          label: COURSE_TYPE_LABEL[type],
        }))}
        onChange={(values) => onChange({ courseType: values as CourseType[] })}
      />
      <MultiSelectField
        id="catalogue-season"
        label="Offered in"
        placeholder="Any season"
        value={filters.season}
        options={SEASONS.map((season) => ({
          value: season,
          label: SEASON_LABEL[season],
        }))}
        onChange={(values) => onChange({ season: values as Season[] })}
      />
      <SelectField
        id="catalogue-availability"
        label="Show"
        value={filters.availability}
        onChange={(event) =>
          onChange({ availability: event.target.value as Availability })
        }
      >
        {AVAILABILITIES.map((availability) => (
          <option key={availability} value={availability}>
            {AVAILABILITY_LABEL[availability]}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

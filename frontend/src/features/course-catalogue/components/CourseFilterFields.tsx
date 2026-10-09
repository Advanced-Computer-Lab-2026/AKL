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
      <SelectField
        id="catalogue-major"
        label="Major"
        value={filters.major}
        onChange={(event) =>
          onChange({ major: event.target.value as Major | "" })
        }
      >
        <option value="">All majors</option>
        {MAJORS.map((major) => (
          <option key={major} value={major}>
            {MAJOR_LABEL[major]}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="catalogue-semester"
        label="Semester"
        value={filters.semester}
        onChange={(event) => onChange({ semester: event.target.value })}
      >
        <option value="">All semesters</option>
        {SEMESTERS.map((semester) => (
          <option key={semester} value={semester}>
            {semester}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="catalogue-type"
        label="Type"
        value={filters.courseType}
        onChange={(event) =>
          onChange({ courseType: event.target.value as CourseType | "" })
        }
      >
        <option value="">All types</option>
        {COURSE_TYPES.map((type) => (
          <option key={type} value={type}>
            {COURSE_TYPE_LABEL[type]}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="catalogue-season"
        label="Offered in"
        value={filters.season}
        onChange={(event) =>
          onChange({ season: event.target.value as Season | "" })
        }
      >
        <option value="">Any season</option>
        {SEASONS.map((season) => (
          <option key={season} value={season}>
            {SEASON_LABEL[season]}
          </option>
        ))}
      </SelectField>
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

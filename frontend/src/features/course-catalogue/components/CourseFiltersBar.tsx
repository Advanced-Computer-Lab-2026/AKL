import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import {
  MAJOR_LABEL,
  MAJORS,
  SEASON_LABEL,
  SEASONS,
  type Major,
  type Season,
} from "@/lib/academic-enums";

import { hasActiveFilters } from "../filters";
import {
  AVAILABILITIES,
  AVAILABILITY_LABEL,
  COURSE_TYPE_LABEL,
  COURSE_TYPES,
  SEMESTERS,
} from "../labels";
import type { Availability, CourseFilters, CourseType } from "../types";

interface CourseFiltersBarProps {
  filters: CourseFilters;
  onChange: (changes: Partial<CourseFilters>) => void;
  onClear: () => void;
}

export function CourseFiltersBar({
  filters,
  onChange,
  onClear,
}: CourseFiltersBarProps) {
  return (
    <form
      role="search"
      aria-label="Filter courses"
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-4"
    >
      <TextField
        id="catalogue-search"
        label="Search"
        type="search"
        placeholder="Search by code or name"
        autoComplete="off"
        value={filters.search}
        onChange={(event) => onChange({ search: event.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
              Semester {semester}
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
      {hasActiveFilters(filters) && (
        <div>
          <Button variant="outline" onClick={onClear}>
            Clear filters
          </Button>
        </div>
      )}
    </form>
  );
}

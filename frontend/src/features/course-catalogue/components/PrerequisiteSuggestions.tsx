import { Plus, X } from "lucide-react";
import * as React from "react";

import { ResourceContent } from "@/components/ResourceContent";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Major } from "@/lib/academic-enums";

import { fetchCourses } from "../api";
import { DEFAULT_FILTERS, toCourseQuery } from "../filters";
import type { CatalogueCourse, PrerequisiteRef } from "../types";

interface PrerequisiteSuggestionsProps {
  /** The course being edited, which can't be its own prerequisite. */
  courseId?: string;
  /** A prerequisite must share a major with the course. */
  majors: readonly Major[];
  /** The course's recommended semester; the closest earlier ones come first. */
  semester: number;
  /** Already chosen, so they're not offered again. */
  chosen: readonly PrerequisiteRef[];
  onAdd: (prerequisite: PrerequisiteRef) => void;
}

/** The most courses the API returns in one page, so the ordering covers them all. */
const SUGGESTION_LIMIT = 100;

/** How many suggestions are listed; any other course is found by searching. */
const MAX_SUGGESTIONS = 10;

/**
 * Orders courses by how well they fit as prerequisites of a course in
 * `semester`: the closest earlier semester first, then the same semester,
 * then later ones; ties go by code.
 */
function bySemesterProximity(semester: number) {
  const rank = (course: CatalogueCourse) => {
    const distance = semester - course.recommendedSemester;
    if (distance > 0) return distance;
    if (distance === 0) return 1000;
    return 2000 - distance;
  };
  return (a: CatalogueCourse, b: CatalogueCourse) =>
    rank(a) - rank(b) || a.code.localeCompare(b.code);
}

/** A search box and the available courses that can be added as prerequisites. */
export function PrerequisiteSuggestions({
  courseId,
  majors,
  semester,
  chosen,
  onAdd,
}: PrerequisiteSuggestionsProps) {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const query = toCourseQuery(
    { ...DEFAULT_FILTERS, search: debouncedSearch },
    1,
    SUGGESTION_LIMIT,
  );
  const { state, reload } = useApiResource(fetchCourses, query);

  return (
    <div className="flex flex-col gap-3">
      <TextField
        id="prerequisite-search"
        label="Add a prerequisite"
        type="search"
        placeholder="Search by code or name"
        autoComplete="off"
        value={search}
        className="[&::-webkit-search-cancel-button]:appearance-none"
        endSlot={
          search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )
        }
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
          if (event.key === "Escape" && search) {
            event.preventDefault();
            setSearch("");
          }
        }}
      />
      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading courses"
      >
        {({ items }) => {
          const options = items
            .filter(
              (course) =>
                course.id !== courseId &&
                !chosen.some((prerequisite) => prerequisite.id === course.id) &&
                course.majors.some((major) => majors.includes(major)),
            )
            .sort(bySemesterProximity(semester))
            .slice(0, MAX_SUGGESTIONS);
          if (options.length === 0) {
            return majors.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Choose the course's majors first.
              </p>
            ) : null;
          }
          return (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {options.map((course) => (
                <li
                  key={course.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span className="text-sm">
                    <span className="font-semibold">{course.code}</span>{" "}
                    {course.name}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onAdd({
                        id: course.id,
                        code: course.code,
                        name: course.name,
                      })
                    }
                  >
                    <Plus aria-hidden="true" />
                    Add
                    <span className="sr-only"> {course.code}</span>
                  </Button>
                </li>
              ))}
            </ul>
          );
        }}
      </ResourceContent>
    </div>
  );
}

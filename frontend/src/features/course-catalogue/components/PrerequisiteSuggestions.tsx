import { Plus } from "lucide-react";
import * as React from "react";

import { ResourceContent } from "@/components/ResourceContent";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { Major } from "@/lib/academic-enums";

import { fetchCourses } from "../api";
import { DEFAULT_FILTERS, toCourseQuery } from "../filters";
import type { PrerequisiteRef } from "../types";

interface PrerequisiteSuggestionsProps {
  /** The course being edited, which can't be its own prerequisite. */
  courseId?: string;
  /** A prerequisite must share a major with the course. */
  majors: readonly Major[];
  /** Already chosen, so they're not offered again. */
  chosen: readonly PrerequisiteRef[];
  onAdd: (prerequisite: PrerequisiteRef) => void;
}

/** A search box and the available courses that can be added as prerequisites. */
export function PrerequisiteSuggestions({
  courseId,
  majors,
  chosen,
  onAdd,
}: PrerequisiteSuggestionsProps) {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const query = toCourseQuery(
    { ...DEFAULT_FILTERS, search: debouncedSearch },
    1,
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
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading courses"
      >
        {({ items }) => {
          const options = items.filter(
            (course) =>
              course.id !== courseId &&
              !chosen.some((prerequisite) => prerequisite.id === course.id) &&
              course.majors.some((major) => majors.includes(major)),
          );
          return options.length > 0 ? (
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
          ) : (
            <p className="text-sm text-muted-foreground">
              {majors.length === 0
                ? "Choose the course's majors first."
                : "No matching courses share a major with this course."}
            </p>
          );
        }}
      </ResourceContent>
    </div>
  );
}

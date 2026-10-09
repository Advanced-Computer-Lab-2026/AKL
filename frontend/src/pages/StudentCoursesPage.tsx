import * as React from "react";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  CoursesTable,
  filterRegisteredCourses,
  TotalCreditsSummary,
  useRegisteredCourses,
  type EmptyReason,
} from "@/features/student-courses";
import { useClientPagination } from "@/hooks/useClientPagination";

const NOT_FINALIZED_MESSAGE = "Your schedule hasn't been finalized yet.";
const NOT_ASSIGNED_MESSAGE = "Your schedule hasn't been assigned yet.";
const NO_COURSES_MESSAGE = "No registered courses yet.";

const EMPTY_MESSAGES: Record<EmptyReason, string> = {
  NOT_FINALIZED: NOT_FINALIZED_MESSAGE,
  NO_SCHEDULE: NOT_ASSIGNED_MESSAGE,
  NO_TERM: NO_COURSES_MESSAGE,
  EMPTY: NO_COURSES_MESSAGE,
};

function formatTerm(term: { academicYear: string; season: string } | null) {
  if (!term) return null;
  const season = term.season.charAt(0) + term.season.slice(1).toLowerCase();
  return `${season} ${term.academicYear}`;
}

export function StudentCoursesPage() {
  const { state, retry } = useRegisteredCourses();
  const [searchTerm, setSearchTerm] = React.useState("");

  const courses = state.status === "ready" ? state.data.courses : [];
  const filteredCourses = filterRegisteredCourses(courses, searchTerm);
  const { pageItems, meta, setPage, setPageSize, resetPage } =
    useClientPagination(filteredCourses);
  const isSearching = searchTerm.trim() !== "";

  const changeSearch = (value: string) => {
    setSearchTerm(value);
    resetPage();
  };

  return (
    <div className="flex max-h-full min-h-0 flex-col gap-5">
      {state.status === "ready" && courses.length > 0 && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={changeSearch}
          searchLabel="Search registered courses"
          placeholder="Search by course code or name"
        />
      )}

      <ListPanel
        title="Registered courses"
        isBusy={state.status === "loading"}
        description={
          state.status === "ready" && state.data.term
            ? formatTerm(state.data.term)
            : undefined
        }
        footer={
          state.status === "ready" && filteredCourses.length > 0 ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          ) : undefined
        }
      >
        {state.status === "loading" && (
          <p className="flex items-center gap-2 px-5 pb-5 text-sm text-muted-foreground">
            <Spinner label="Loading your courses" />
            Loading your courses…
          </p>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-start gap-3 px-5 pb-5">
            <Alert>{state.message}</Alert>
            <Button variant="outline" size="lg" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" && courses.length === 0 && (
          <ListEmptyState
            message={EMPTY_MESSAGES[state.data.emptyReason ?? "EMPTY"]}
          />
        )}

        {state.status === "ready" && courses.length > 0 && (
          <>
            <div className="px-5 pb-4">
              <TotalCreditsSummary
                totalCreditHours={state.data.totalCreditHours}
              />
            </div>
            {filteredCourses.length > 0 ? (
              <CoursesTable courses={pageItems} />
            ) : (
              <ListEmptyState
                message={
                  isSearching
                    ? "No courses match your search."
                    : NO_COURSES_MESSAGE
                }
              >
                {isSearching && (
                  <Button size="lg" onClick={() => changeSearch("")}>
                    Clear search
                  </Button>
                )}
              </ListEmptyState>
            )}
          </>
        )}
      </ListPanel>
    </div>
  );
}

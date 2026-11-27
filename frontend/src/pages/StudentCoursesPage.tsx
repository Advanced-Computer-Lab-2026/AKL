import { BookOpen, SearchX } from "lucide-react";
import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  CoursesTable,
  filterRegisteredCourses,
  formatCreditHours,
  useRegisteredCourses,
  type EmptyReason,
} from "@/features/student-courses";
import { useClientPagination } from "@/hooks/useClientPagination";
import { formatTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

const NOT_FINALIZED_MESSAGE = "Your schedule hasn't been finalized yet.";
const NOT_ASSIGNED_MESSAGE = "Your schedule hasn't been assigned yet.";
const NO_COURSES_MESSAGE = "No registered courses yet.";

const EMPTY_MESSAGES: Record<EmptyReason, string> = {
  NOT_FINALIZED: NOT_FINALIZED_MESSAGE,
  NO_SCHEDULE: NOT_ASSIGNED_MESSAGE,
  NO_TERM: NO_COURSES_MESSAGE,
  EMPTY: NO_COURSES_MESSAGE,
};

export function StudentCoursesPage() {
  const { state, retry } = useRegisteredCourses();
  const [params] = useSearchParams();
  const [searchTerm, setSearchTerm] = React.useState(params.get("q") ?? "");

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
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <PageHeader
        title="Courses"
        description="The courses you're registered for this term."
      />
      {state.status === "ready" && courses.length > 0 && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={changeSearch}
          searchLabel="Search registered courses"
          placeholder="Search by course code or name"
        />
      )}

      <ListPanel
        title="Registered Courses"
        isTitleVisible={false}
        isBusy={state.status === "loading"}
        className={cn(
          state.status === "ready" &&
            (courses.length === 0 || filteredCourses.length === 0) &&
            "flex-1",
        )}
        aside={
          state.status === "ready" && courses.length > 0 ? (
            <p className="font-heading text-xl font-semibold">
              {formatCreditHours(state.data.totalCreditHours)}
            </p>
          ) : undefined
        }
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
          <IconLoader label="Loading your courses" />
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
            size="page"
            icon={BookOpen}
            message={EMPTY_MESSAGES[state.data.emptyReason ?? "EMPTY"]}
          />
        )}

        {state.status === "ready" && courses.length > 0 && (
          <>
            {filteredCourses.length > 0 ? (
              <CoursesTable courses={pageItems} search={searchTerm} />
            ) : (
              <ListEmptyState
                size="page"
                icon={SearchX}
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

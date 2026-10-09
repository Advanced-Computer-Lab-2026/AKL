import * as React from "react";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useClientPagination } from "@/hooks/useClientPagination";
import {
  StudentDirectoryFilters,
  StudentDirectoryTable,
  useDirectoryStudents,
} from "@/features/student-directory";
import {
  countActiveDirectoryFilters,
  EMPTY_DIRECTORY_FILTERS,
  filterDirectoryStudents,
  type DirectoryFilters,
} from "@/features/student-directory/filters";
import { studentAcademicHistoryPath } from "@/lib/routes";

export function StudentDirectoryPage() {
  const { state, retry } = useDirectoryStudents();
  const { user } = useAuth();
  const schedulesBase =
    user?.role === "COORDINATOR" ? "/coordinator/students" : "/admin/users";
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filters, setFilters] = React.useState<DirectoryFilters>(
    EMPTY_DIRECTORY_FILTERS,
  );

  const filteredStudents =
    state.status === "ready"
      ? filterDirectoryStudents(state.students, searchTerm, filters)
      : [];
  const { pageItems, meta, setPage, setPageSize, resetPage } =
    useClientPagination(filteredStudents);
  const activeCount = countActiveDirectoryFilters(searchTerm, filters);
  const isFiltering = activeCount > 0;
  const total = filteredStudents.length;

  // Any change to the search or a filter goes back to the first page.
  const changeSearch = (value: string) => {
    setSearchTerm(value);
    resetPage();
  };
  const changeFilter = (field: keyof DirectoryFilters, value: string) => {
    setFilters((current) => ({ ...current, [field]: value }));
    resetPage();
  };
  const clearAll = () => {
    setSearchTerm("");
    setFilters(EMPTY_DIRECTORY_FILTERS);
    resetPage();
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Student Directory
        </h1>
        <p className="mt-1 text-muted-foreground">
          View every GUC student and their current scheduling workflow.
        </p>
      </header>

      {state.status === "ready" && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={changeSearch}
          searchLabel="Search students"
          placeholder="Search by student ID, full name or GUC email"
          filters={{
            activeCount,
            onClear: clearAll,
            panel: (
              <StudentDirectoryFilters
                students={state.students}
                advisors={state.advisors}
                value={filters}
                onChange={changeFilter}
              />
            ),
          }}
        />
      )}

      {state.status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner label="Loading students" />
          Loading students…
        </p>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" && (
        <ListPanel
          title="GUC students"
          isTitleVisible={false}
          description={
            isFiltering
              ? `${total} of ${state.students.length} students match`
              : `${state.students.length} students`
          }
          footer={
            total > 0 ? (
              <Pagination
                meta={meta}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            ) : undefined
          }
        >
          {total > 0 ? (
            <StudentDirectoryTable
              students={pageItems}
              search={searchTerm}
              getDetailsHref={(id) => `${schedulesBase}/${id}`}
              getScheduleHref={(id) => `${schedulesBase}/${id}/schedule`}
              getHistoryHref={
                user?.role === "COORDINATOR"
                  ? (id) => studentAcademicHistoryPath("COORDINATOR", id)
                  : undefined
              }
            />
          ) : (
            <ListEmptyState
              message={
                isFiltering
                  ? "No students match these filters."
                  : "No GUC students were found."
              }
            >
              {isFiltering && (
                <Button size="lg" onClick={clearAll}>
                  Clear filters
                </Button>
              )}
            </ListEmptyState>
          )}
        </ListPanel>
      )}
    </div>
  );
}

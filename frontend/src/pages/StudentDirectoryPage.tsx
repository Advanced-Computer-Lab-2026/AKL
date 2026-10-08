import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { Filter } from "lucide-react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  StudentDirectoryFilters,
  StudentDirectoryTable,
  useDirectoryStudents,
} from "@/features/student-directory";
import {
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
  const [filters, setFilters] =
    React.useState<DirectoryFilters>(EMPTY_DIRECTORY_FILTERS);

  const filteredStudents =
    state.status === "ready"
      ? filterDirectoryStudents(state.students, searchTerm, filters)
      : [];
  const hasFilters =
    searchTerm.trim() !== "" ||
    Object.values(filters).some((value) => value !== "");

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Student directory
        </h1>
        <p className="mt-1 text-muted-foreground">
          View every GUC student and their current scheduling workflow.
        </p>
      </header>

      {state.status === "ready" && (
        <div className="flex flex-wrap items-end gap-3">
          <TextField
            id="student-search"
            label="Search students"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by student ID, full name, or GUC email"
            autoComplete="off"
            className="min-w-60 flex-1"
          />
          <Popover.Root>
            <Popover.Trigger
              render={
                <Button
                  variant="outline"
                  aria-label="Open student filters"
                  className="relative mb-px"
                />
              }
            >
              <Filter aria-hidden="true" />
              <span>Filters</span>
              {Object.values(filters).filter(Boolean).length > 0 && (
                <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                  {Object.values(filters).filter(Boolean).length}
                </span>
              )}
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                side="bottom"
                align="end"
                sideOffset={8}
                className="z-50 w-[min(42rem,calc(100vw-2rem))]"
              >
                <Popover.Popup className="max-h-[min(80vh,42rem)] overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-lg outline-none sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <Popover.Title className="font-heading text-xl font-semibold">
                      Filter students
                    </Popover.Title>
                    {Object.values(filters).some(Boolean) && (
                      <Button
                        variant="outline"
                        onClick={() => setFilters(EMPTY_DIRECTORY_FILTERS)}
                      >
                        Clear filters
                      </Button>
                    )}
                  </div>
                  <StudentDirectoryFilters
                    students={state.students}
                    value={filters}
                    onChange={(field, value) =>
                      setFilters((current) => ({ ...current, [field]: value }))
                    }
                  />
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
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
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" &&
        (filteredStudents.length > 0 ? (
          <StudentDirectoryTable
            students={filteredStudents}
            getDetailsHref={(id) => `${schedulesBase}/${id}`}
            getScheduleHref={(id) => `${schedulesBase}/${id}/schedule`}
            getHistoryHref={
              user?.role === "COORDINATOR"
                ? (id) => studentAcademicHistoryPath("COORDINATOR", id)
                : undefined
            }
          />
        ) : hasFilters ? (
          <Alert variant="info">No students match the current search and filters.</Alert>
        ) : (
          <Alert variant="info">No GUC students were found.</Alert>
        ))}
    </div>
  );
}

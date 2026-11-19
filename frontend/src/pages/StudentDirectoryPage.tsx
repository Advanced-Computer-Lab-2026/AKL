import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { X } from "lucide-react";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { IconLoader } from "@/components/IconLoader";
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
import { cn } from "@/lib/utils";

export function StudentDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, retry } = useDirectoryStudents();
  const { user } = useAuth();
  const schedulesBase =
    user?.role === "COORDINATOR" ? "/coordinator/students" : "/admin/students";

  const parseParams = React.useCallback(() => {
    const getArray = (key: string, alias?: string): string[] => {
      const val =
        searchParams.get(key) || (alias ? searchParams.get(alias) : null);
      if (!val) return [];
      return val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    };

    const q = searchParams.get("q") || searchParams.get("search") || "";
    const onlyPending =
      searchParams.get("onlyPendingWork") === "true" ||
      searchParams.get("pendingOnly") === "true";

    const parsedFilters: DirectoryFilters = {
      studentType: getArray("studentType"),
      assignedAdvisor: getArray("assignedAdvisor", "advisorId"),
      major: getArray("major"),
      currentSemester: getArray("currentSemester", "semester"),
      academicStanding: getArray("academicStanding"),
      workflowStatus: getArray("workflowStatus"),
      blockingStep: getArray("blockingStep", "blockingBy"),
      accountStatus: getArray("accountStatus"),
      onlyPendingWork: onlyPending,
    };

    return { q, parsedFilters };
  }, [searchParams]);

  const [searchTerm, setSearchTerm] = React.useState(() => parseParams().q);
  const [filters, setFilters] = React.useState<DirectoryFilters>(
    () => parseParams().parsedFilters,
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

  // Synchronize state when URL query parameters change (e.g. navigation from dashboard)
  React.useEffect(() => {
    const { q, parsedFilters } = parseParams();
    setSearchTerm(q);
    setFilters(parsedFilters);
    resetPage();
  }, [parseParams, resetPage]);

  const syncParamsToUrl = (newFilters: DirectoryFilters, newSearch: string) => {
    const nextParams = new URLSearchParams();
    if (newSearch.trim()) nextParams.set("q", newSearch.trim());
    if (newFilters.onlyPendingWork) nextParams.set("onlyPendingWork", "true");
    if (newFilters.studentType.length)
      nextParams.set("studentType", newFilters.studentType.join(","));
    if (newFilters.assignedAdvisor.length)
      nextParams.set("assignedAdvisor", newFilters.assignedAdvisor.join(","));
    if (newFilters.major.length)
      nextParams.set("major", newFilters.major.join(","));
    if (newFilters.currentSemester.length)
      nextParams.set("currentSemester", newFilters.currentSemester.join(","));
    if (newFilters.academicStanding.length)
      nextParams.set("academicStanding", newFilters.academicStanding.join(","));
    if (newFilters.workflowStatus.length)
      nextParams.set("workflowStatus", newFilters.workflowStatus.join(","));
    if (newFilters.blockingStep.length)
      nextParams.set("blockingStep", newFilters.blockingStep.join(","));
    if (newFilters.accountStatus.length)
      nextParams.set("accountStatus", newFilters.accountStatus.join(","));
    setSearchParams(nextParams, { replace: true });
  };

  // Synchronize state when URL query parameters change (e.g. navigation from dashboard)
  React.useEffect(() => {
    const { q, parsedFilters } = parseParams();
    setSearchTerm(q);
    setFilters(parsedFilters);
    resetPage();
  }, [parseParams, resetPage]);

  const syncParamsToUrl = (
    newFilters: DirectoryFilters,
    newSearch: string,
  ) => {
    const nextParams = new URLSearchParams();
    if (newSearch.trim()) nextParams.set("q", newSearch.trim());
    if (newFilters.onlyPendingWork) nextParams.set("onlyPendingWork", "true");
    if (newFilters.studentType.length)
      nextParams.set("studentType", newFilters.studentType.join(","));
    if (newFilters.assignedAdvisor.length)
      nextParams.set("assignedAdvisor", newFilters.assignedAdvisor.join(","));
    if (newFilters.major.length)
      nextParams.set("major", newFilters.major.join(","));
    if (newFilters.currentSemester.length)
      nextParams.set("currentSemester", newFilters.currentSemester.join(","));
    if (newFilters.academicStanding.length)
      nextParams.set("academicStanding", newFilters.academicStanding.join(","));
    if (newFilters.workflowStatus.length)
      nextParams.set("workflowStatus", newFilters.workflowStatus.join(","));
    if (newFilters.blockingStep.length)
      nextParams.set("blockingStep", newFilters.blockingStep.join(","));
    if (newFilters.accountStatus.length)
      nextParams.set("accountStatus", newFilters.accountStatus.join(","));
    setSearchParams(nextParams, { replace: true });
  };

  // Any change to the search or a filter goes back to the first page.
  const changeSearch = (value: string) => {
    setSearchTerm(value);
    syncParamsToUrl(filters, value);
    resetPage();
  };

  const changeFilter = (field: keyof DirectoryFilters, value: string[]) => {
    const next = { ...filters, [field]: value };
    setFilters(next);
    syncParamsToUrl(next, searchTerm);
    resetPage();
  };

  const clearAll = () => {
    setSearchTerm("");
    setFilters(EMPTY_DIRECTORY_FILTERS);
    setSearchParams(new URLSearchParams(), { replace: true });
    resetPage();
  };

  const removeArrayFilterItem = (
    field: keyof DirectoryFilters,
    item: string,
  ) => {
    const current = (filters[field] as string[]) || [];
    const nextList = current.filter((x) => x !== item);
    const updated = { ...filters, [field]: nextList };
    setFilters(updated);
    syncParamsToUrl(updated, searchTerm);
    resetPage();
  };

  const removeOnlyPending = () => {
    const updated = { ...filters, onlyPendingWork: false };
    setFilters(updated);
    syncParamsToUrl(updated, searchTerm);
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
          actions={
            <button
              type="button"
              onClick={() => {
                const nextVal = !filters.onlyPendingWork;
                const updated = { ...filters, onlyPendingWork: nextVal };
                setFilters(updated);
                syncParamsToUrl(updated, searchTerm);
                resetPage();
              }}
              className={cn(
                "flex h-14 items-center gap-2 rounded-2xl border px-4 font-semibold text-sm transition focus-visible:outline-2 focus-visible:outline-ring",
                filters.onlyPendingWork
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              Only Pending Work
            </button>
          }
        />
      )}

      {/* Active Filter Indicators */}
      {isFiltering && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
          <span className="font-semibold text-muted-foreground">
            Active filters:
          </span>
          {filters.onlyPendingWork && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5">
              <strong>Only pending work</strong>
              <button
                type="button"
                onClick={removeOnlyPending}
                className="hover:text-destructive"
                aria-label="Remove only pending work filter"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          {filters.studentType.map((type) => (
            <span
              key={type}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Type: <strong>{type}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("studentType", type)}
                className="hover:text-destructive"
                aria-label={`Remove student type ${type}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.workflowStatus.map((status) => (
            <span
              key={status}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Status: <strong>{status}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("workflowStatus", status)}
                className="hover:text-destructive"
                aria-label={`Remove workflow status ${status}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.blockingStep.map((step) => (
            <span
              key={step}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Blocking: <strong>{step}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("blockingStep", step)}
                className="hover:text-destructive"
                aria-label={`Remove blocking step ${step}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.assignedAdvisor.map((adv) => {
            const advisorObj = state.advisors.find((a) => a.id === adv);
            const advisorLabel =
              advisorObj?.fullName ||
              (adv === "__UNASSIGNED__" || adv === "UNASSIGNED"
                ? "Unassigned"
                : adv);
            return (
              <span
                key={adv}
                className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
              >
                Advisor: <strong>{advisorLabel}</strong>
                <button
                  type="button"
                  onClick={() => removeArrayFilterItem("assignedAdvisor", adv)}
                  className="hover:text-destructive"
                  aria-label={`Remove advisor filter ${advisorLabel}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
          {filters.major.map((m) => (
            <span
              key={m}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Major: <strong>{m}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("major", m)}
                className="hover:text-destructive"
                aria-label={`Remove major ${m}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {searchTerm.trim() && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5">
              Search: <strong>"{searchTerm.trim()}"</strong>
              <button
                type="button"
                onClick={() => changeSearch("")}
                className="hover:text-destructive"
                aria-label="Clear search text"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Active Filter Indicators */}
      {isFiltering && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
          <span className="font-semibold text-muted-foreground">
            Active filters:
          </span>
          {filters.onlyPendingWork && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5">
              <strong>Only pending work</strong>
              <button
                type="button"
                onClick={removeOnlyPending}
                className="hover:text-destructive"
                aria-label="Remove only pending work filter"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          {filters.studentType.map((type) => (
            <span
              key={type}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Type: <strong>{type}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("studentType", type)}
                className="hover:text-destructive"
                aria-label={`Remove student type ${type}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.workflowStatus.map((status) => (
            <span
              key={status}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Status: <strong>{status}</strong>
              <button
                type="button"
                onClick={() =>
                  removeArrayFilterItem("workflowStatus", status)
                }
                className="hover:text-destructive"
                aria-label={`Remove workflow status ${status}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.blockingStep.map((step) => (
            <span
              key={step}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Blocking: <strong>{step}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("blockingStep", step)}
                className="hover:text-destructive"
                aria-label={`Remove blocking step ${step}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {filters.assignedAdvisor.map((adv) => {
            const advisorObj = state.advisors.find((a) => a.id === adv);
            const advisorLabel =
              advisorObj?.fullName ||
              (adv === "__UNASSIGNED__" || adv === "UNASSIGNED"
                ? "Unassigned"
                : adv);
            return (
              <span
                key={adv}
                className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
              >
                Advisor: <strong>{advisorLabel}</strong>
                <button
                  type="button"
                  onClick={() => removeArrayFilterItem("assignedAdvisor", adv)}
                  className="hover:text-destructive"
                  aria-label={`Remove advisor filter ${advisorLabel}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
          {filters.major.map((m) => (
            <span
              key={m}
              className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
            >
              Major: <strong>{m}</strong>
              <button
                type="button"
                onClick={() => removeArrayFilterItem("major", m)}
                className="hover:text-destructive"
                aria-label={`Remove major ${m}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          {searchTerm.trim() && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5">
              Search: <strong>"{searchTerm.trim()}"</strong>
              <button
                type="button"
                onClick={() => changeSearch("")}
                className="hover:text-destructive"
                aria-label="Clear search text"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {state.status === "loading" && <IconLoader label="Loading students" />}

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

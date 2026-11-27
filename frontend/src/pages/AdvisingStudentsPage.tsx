import { Users } from "lucide-react";
import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  AdvisingFilterFields,
  MyStudentsButton,
  StudentList,
  formatTerm,
  useAdvisingStudents,
  type AdvisingFilterValues,
} from "@/features/advising-students";
import { advisingStudentDetailsPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

/** Where each filter lives in the URL, so refresh and the back button keep them. */
const PARAM: Record<keyof AdvisingFilterValues, string> = {
  advisor: "advisor",
  major: "major",
  advisingReason: "reason",
  scheduleStatus: "status",
  pendingRequestType: "request",
  search: "q",
};

const FILTER_KEYS = Object.keys(PARAM) as Array<keyof AdvisingFilterValues>;

/**
 * Filters, search and page live in the URL (?advisor=me&major=CS&q=ali&page=2).
 * Changing any filter or the search goes back to page 1.
 */
function useListState() {
  const [params, setParams] = useSearchParams();

  const filters = React.useMemo<AdvisingFilterValues>(() => {
    return {
      advisor: (params.get("advisor") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      major: (params.get("major") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      advisingReason: (params.get("reason") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      scheduleStatus: (params.get("status") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      pendingRequestType: (params.get("request") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      search: (params.get("q") ?? "").trim(),
    };
  }, [params]);

  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;

  const update = React.useCallback(
    (
      changes: Partial<AdvisingFilterValues> & { page?: number },
      { replace = false } = {},
    ) => {
      setParams(
        (current) => {
          const next = new URLSearchParams();
          for (const key of FILTER_KEYS) {
            const raw =
              key in changes
                ? changes[key]
                : key === "search"
                  ? (current.get("q") ?? "")
                  : (current.get(PARAM[key]) ?? "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);

            if (Array.isArray(raw)) {
              if (raw.length > 0) next.set(PARAM[key], raw.join(","));
            } else if (typeof raw === "string" && raw.trim()) {
              next.set(PARAM[key], raw.trim());
            }
          }
          if (changes.page && changes.page > 1)
            next.set("page", String(changes.page));
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const clear = React.useCallback(
    () => setParams(new URLSearchParams()),
    [setParams],
  );

  return { filters, page, update, clear };
}

export function AdvisingStudentsPage() {
  const { filters, page, update, clear } = useListState();
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const { status, students, meta, errorMessage, retry } = useAdvisingStudents(
    filters,
    page,
    pageSize,
  );
  const panelRef = React.useRef<HTMLElement>(null);
  const activeCount =
    filters.advisor.length +
    filters.major.length +
    filters.advisingReason.length +
    filters.scheduleStatus.length +
    filters.pendingRequestType.length +
    (filters.search ? 1 : 0);
  const isFiltering = activeCount > 0;

  const handleSearch = React.useCallback(
    // Typing replaces the history entry, so Back doesn't step through every keystroke.
    (value: string) => update({ search: value }, { replace: true }),
    [update],
  );

  const goToPage = (nextPage: number) => {
    update({ page: nextPage });
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    panelRef.current?.scrollIntoView({
      block: "start",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <div>
        <h2 className="font-heading text-2xl font-semibold">
          Advising Students
        </h2>
        <p className="text-sm text-muted-foreground">
          {meta?.term
            ? `All advising students for ${formatTerm(meta.term)}. Yours are listed first.`
            : meta
              ? "No term is in progress, so no schedules are shown yet."
              : "All advising students for the current term."}
        </p>
      </div>

      <SearchFilterBar
        searchValue={filters.search}
        onSearch={handleSearch}
        searchLabel="Search advising students"
        placeholder="Search by student ID (64-12345), name or GUC email"
        debounceMs={300}
        maxLength={100}
        actions={
          <MyStudentsButton
            isActive={filters.advisor.includes("me")}
            count={meta?.counts.mine ?? null}
            onToggle={() =>
              update({
                advisor: filters.advisor.includes("me")
                  ? filters.advisor.filter((a) => a !== "me")
                  : [...filters.advisor, "me"],
              })
            }
          />
        }
        filters={{
          activeCount,
          onClear: clear,
          panel: (
            <AdvisingFilterFields
              values={filters}
              options={meta?.options ?? null}
              onChange={(field, value) => update({ [field]: value })}
            />
          ),
        }}
      />

      <ListPanel
        ref={panelRef}
        title="Students"
        isTitleVisible={false}
        className={
          (status === "ready" || status === "refreshing") &&
          meta &&
          students.length === 0
            ? "flex-1"
            : undefined
        }
        isBusy={status === "loading" || status === "refreshing"}
        description={
          meta
            ? isFiltering
              ? `${meta.total} of ${meta.counts.all} students match`
              : `${meta.counts.all} students`
            : status === "error"
              ? "Not found"
              : "Loading…"
        }
        footer={
          (status === "ready" || status === "refreshing") && meta ? (
            <Pagination
              meta={meta}
              onPageChange={goToPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                update({ page: 1 });
              }}
            />
          ) : undefined
        }
      >
        {status === "loading" && (
          <div className="grid min-h-60 place-items-center">
            <IconLoader label="Loading advising students" />
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-start gap-3 px-5 pb-5">
            <Alert>{errorMessage}</Alert>
            <Button variant="outline" size="lg" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {(status === "ready" || status === "refreshing") &&
          meta &&
          (students.length === 0 ? (
            <ListEmptyState
              size="page"
              icon={Users}
              message={
                isFiltering
                  ? "No students match these filters."
                  : "There are no advising students yet."
              }
            >
              {isFiltering && (
                <Button size="lg" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </ListEmptyState>
          ) : (
            <div
              className={cn(
                "transition-opacity motion-reduce:transition-none",
                status === "refreshing" && "opacity-50",
              )}
            >
              <StudentList
                students={students}
                caption="Advising students"
                search={filters.search}
                getDetailsHref={advisingStudentDetailsPath}
              />
            </div>
          ))}
      </ListPanel>
    </div>
  );
}

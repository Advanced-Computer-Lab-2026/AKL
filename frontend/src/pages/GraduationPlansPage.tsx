import { GraduationCap } from "lucide-react";
import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import {
  CandidateList,
  useGraduationCandidates,
} from "@/features/graduation-plans";
import { graduationPlanEditorPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

/** Search and page live in the URL (?q=ahmed&page=2), so refresh and Back keep them. */
function useListState() {
  const [params, setParams] = useSearchParams();
  const search = (params.get("q") ?? "").trim();
  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;

  const update = React.useCallback(
    (changes: { search?: string; page?: number }, { replace = false } = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams();
          const value = (
            "search" in changes ? changes.search : current.get("q")
          )?.trim();
          if (value) next.set("q", value);
          if (changes.page && changes.page > 1)
            next.set("page", String(changes.page));
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  return { search, page, update };
}

/**
 * Req 103: the advisor's advising students, each of whom may get a graduation
 * plan, with where their plan stands.
 */
export function GraduationPlansPage() {
  const { search, page, update } = useListState();
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const { status, candidates, meta, errorMessage, retry } =
    useGraduationCandidates(search, page, pageSize);
  const panelRef = React.useRef<HTMLElement>(null);
  const isSearching = search !== "";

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
          Graduation Plans
        </h2>
        <p className="text-sm text-muted-foreground">
          Your advising students, each with their graduation plan.
        </p>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearch={handleSearch}
        searchLabel="Search students"
        placeholder="Search by student ID (56-50101), name or GUC email"
        debounceMs={300}
        maxLength={100}
      />

      <ListPanel
        ref={panelRef}
        title="Students"
        isTitleVisible={false}
        className={
          (status === "ready" || status === "refreshing") &&
          meta &&
          candidates.length === 0
            ? "flex-1"
            : undefined
        }
        isBusy={status === "loading" || status === "refreshing"}
        description={
          meta
            ? isSearching
              ? `${meta.total} students match`
              : `${meta.total} students`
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
            <IconLoader label="Loading students" />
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
          (candidates.length === 0 ? (
            <ListEmptyState
              size="page"
              icon={GraduationCap}
              message={
                isSearching
                  ? "No students match this search."
                  : "You have no advising students yet."
              }
            >
              {isSearching && (
                <Button size="lg" onClick={() => update({ search: "" })}>
                  Clear search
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
              <CandidateList
                candidates={candidates}
                search={search}
                getStudentHref={graduationPlanEditorPath}
              />
            </div>
          ))}
      </ListPanel>
    </div>
  );
}

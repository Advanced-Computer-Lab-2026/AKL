import { ArrowLeftRight } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { cn } from "@/lib/utils";

import { buildSlotChangeQuery, countActiveFilters } from "../filters";
import { useSlotChangeFilters } from "../hooks/useSlotChangeFilters";
import { useSlotChangeRequests } from "../hooks/useSlotChangeRequests";
import { SlotChangeFilterFields } from "./SlotChangeFilterFields";
import { SlotChangeList } from "./SlotChangeList";

interface SlotChangeRequestsViewProps {
  /** Opens a request (Req 46). */
  getDetailsHref: (requestId: string) => string;
  /** The Coordinator sees every student's request and can filter by advisor. */
  isCoordinator: boolean;
}

/**
 * Reqs 43-46: the slot-change requests the signed-in Advisor or Coordinator may
 * see, searchable by student ID, name or course code and filterable by status,
 * advisor, course and submission date. Opening one is a link in the list.
 */
export function SlotChangeRequestsView({
  getDetailsHref,
  isCoordinator,
}: SlotChangeRequestsViewProps) {
  const { filters, page, update, clear } = useSlotChangeFilters();
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const { status, requests, meta, errorMessage, retry } = useSlotChangeRequests(
    buildSlotChangeQuery(filters, page, pageSize),
  );
  const panelRef = React.useRef<HTMLElement>(null);
  const activeCount = countActiveFilters(filters);
  const isFiltering = activeCount > 0;
  const hasResult = (status === "ready" || status === "refreshing") && meta;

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

  const description = meta
    ? isFiltering
      ? `${meta.total} of ${meta.counts.all} requests match`
      : `${meta.counts.all} ${meta.counts.all === 1 ? "request" : "requests"} · ${meta.counts.pending} pending`
    : status === "error"
      ? "Not found"
      : "Loading…";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <SearchFilterBar
        searchValue={filters.search}
        onSearch={handleSearch}
        searchLabel="Search slot-change requests"
        placeholder="Search by student ID (64-12345), name or course code"
        debounceMs={300}
        maxLength={100}
        filters={{
          activeCount,
          onClear: clear,
          panel: (
            <SlotChangeFilterFields
              values={filters}
              options={meta?.options ?? null}
              onChange={(field, value) => update({ [field]: value })}
              onDatesChange={(range) => update(range)}
            />
          ),
        }}
      />

      <ListPanel
        ref={panelRef}
        title="Slot-change requests"
        isTitleVisible={false}
        className={hasResult && requests.length === 0 ? "flex-1" : undefined}
        isBusy={status === "loading" || status === "refreshing"}
        description={description}
        footer={
          hasResult && meta.total > 0 ? (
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
            <IconLoader label="Loading slot-change requests" />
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

        {hasResult &&
          (requests.length === 0 ? (
            <ListEmptyState
              size="page"
              icon={ArrowLeftRight}
              message={
                isFiltering
                  ? "No requests match these filters."
                  : meta.term
                    ? isCoordinator
                      ? "No slot-change requests yet. Advising students can ask to change a lecture, tutorial or lab once their schedule is ready for review."
                      : "No slot-change requests from your students yet. They can ask once their schedule is ready for review."
                    : "No term is in progress, so there are no requests yet."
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
              <SlotChangeList
                requests={requests}
                search={filters.search}
                getDetailsHref={getDetailsHref}
                showAdvisor={isCoordinator}
              />
            </div>
          ))}
      </ListPanel>
    </div>
  );
}

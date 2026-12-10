import { CalendarDays } from "lucide-react";
import * as React from "react";
import { Link, useSearchParams } from "react-router";

import { useAssistantFilterListener } from "@/features/assistant";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import {
  countActiveTermFilters,
  EMPTY_TERM_FILTERS,
  fetchTerms,
  filterTerms,
  TermFilterFields,
  TermTable,
  type TermFilters,
  type TermStatus,
} from "@/features/academic-terms";
import { useApiResource } from "@/hooks/useApiResource";
import { useClientPagination } from "@/hooks/useClientPagination";
import { ADMIN_TERMS_ROUTE } from "@/lib/navigation";

export function AcademicTermsPage() {
  const [searchParams] = useSearchParams();
  const { state, reload } = useApiResource(fetchTerms);
  const [searchTerm, setSearchTerm] = React.useState(() =>
    (searchParams.get("q") ?? "").trim(),
  );
  const [filters, setFilters] = React.useState<TermFilters>(() => ({
    ...EMPTY_TERM_FILTERS,
    status: (searchParams.get("status") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean) as TermStatus[],
  }));

  const terms = state.status === "ready" ? state.data : [];
  const filteredTerms = filterTerms(terms, searchTerm, filters);
  const { pageItems, meta, setPage, setPageSize, resetPage } =
    useClientPagination(filteredTerms);
  const activeCount = countActiveTermFilters(searchTerm, filters);
  const isFiltering = activeCount > 0;

  // Any change to the search or a filter goes back to the first page.
  const changeSearch = (value: string) => {
    setSearchTerm(value);
    resetPage();
  };
  const changeFilters = (changes: Partial<TermFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    resetPage();
  };
  const clearAll = () => {
    setSearchTerm("");
    setFilters(EMPTY_TERM_FILTERS);
    resetPage();
  };

  useAssistantFilterListener("/admin/terms", (detail) => {
    if (detail.clear) {
      clearAll();
      return;
    }
    if (typeof detail.search === "string") {
      changeSearch(detail.search);
    }
    if (detail.filters) {
      const toArr = (v: unknown) =>
        Array.isArray(v)
          ? v.map(String)
          : typeof v === "string" && v.trim()
            ? v.split(",").map((s) => s.trim())
            : undefined;
      const next: Partial<TermFilters> = {};
      if (toArr(detail.filters.season)) {
        next.season = toArr(detail.filters.season) as TermFilters["season"];
      }
      if (toArr(detail.filters.status)) {
        next.status = toArr(detail.filters.status) as TermFilters["status"];
      }
      if (Object.keys(next).length > 0) {
        changeFilters(next);
      }
    }
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <PageHeader
        title="Academic Terms"
        description="Each term's dates and the deadlines that block advising and schedule swaps."
        action={
          <Button render={<Link to={`${ADMIN_TERMS_ROUTE}/new`} />}>
            New term
          </Button>
        }
      />

      {state.status === "ready" && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={changeSearch}
          searchLabel="Search terms"
          placeholder="Search by year, season or status"
          filters={{
            activeCount,
            onClear: clearAll,
            panel: (
              <TermFilterFields value={filters} onChange={changeFilters} />
            ),
          }}
        />
      )}

      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading terms"
      >
        {() => (
          <ListPanel
            title="All terms"
            isTitleVisible={false}
            className={filteredTerms.length === 0 ? "flex-1" : undefined}
            description={
              isFiltering
                ? `${filteredTerms.length} of ${terms.length} terms match`
                : `${terms.length} ${terms.length === 1 ? "term" : "terms"}`
            }
            footer={
              filteredTerms.length > 0 ? (
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              ) : undefined
            }
          >
            {filteredTerms.length > 0 ? (
              <TermTable
                terms={pageItems}
                search={searchTerm}
                getEditHref={(id) => `${ADMIN_TERMS_ROUTE}/${id}`}
              />
            ) : (
              <ListEmptyState
                size="page"
                icon={CalendarDays}
                message={
                  isFiltering
                    ? "No terms match these filters."
                    : "No academic terms yet. Create the first one."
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
      </ResourceContent>
    </div>
  );
}

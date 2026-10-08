import * as React from "react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  countActiveTemplateFilters,
  EMPTY_TEMPLATE_FILTERS,
  fetchTemplates,
  filterTemplates,
  TemplateFilterFields,
  TemplateTable,
  type TemplateFilters,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useClientPagination } from "@/hooks/useClientPagination";

export function ScheduleTemplatesPage() {
  const { state, reload } = useApiResource(fetchTemplates);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filters, setFilters] = React.useState<TemplateFilters>(
    EMPTY_TEMPLATE_FILTERS,
  );

  const templates = state.status === "ready" ? state.data : [];
  const filteredTemplates = filterTemplates(templates, searchTerm, filters);
  const { pageItems, meta, setPage, resetPage } =
    useClientPagination(filteredTemplates);
  const activeCount = countActiveTemplateFilters(searchTerm, filters);
  const isFiltering = activeCount > 0;

  // Any change to the search or a filter goes back to the first page.
  const changeSearch = (value: string) => {
    setSearchTerm(value);
    resetPage();
  };
  const changeFilters = (changes: Partial<TemplateFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    resetPage();
  };
  const clearAll = () => {
    setSearchTerm("");
    setFilters(EMPTY_TEMPLATE_FILTERS);
    resetPage();
  };

  return (
    <div className="flex max-w-[min(100%,88rem)] flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold">
            Schedule templates
          </h1>
          <p className="mt-1 text-muted-foreground">
            Standard weekly schedules for normal students, by major, semester
            and study group.
          </p>
        </div>
        <Button render={<Link to="/coordinator/schedules/new" />}>
          New template
        </Button>
      </header>

      {state.status === "ready" && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={changeSearch}
          searchLabel="Search templates"
          placeholder="Search by major, semester or group"
          filters={{
            activeCount,
            onClear: clearAll,
            panel: (
              <TemplateFilterFields
                templates={templates}
                value={filters}
                onChange={changeFilters}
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
          <Spinner label="Loading templates" />
          Loading templates…
        </p>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" && (
        <ListPanel
          title="Standard schedule templates"
          isTitleVisible={false}
          description={
            isFiltering
              ? `${filteredTemplates.length} of ${templates.length} templates match`
              : `${templates.length} ${templates.length === 1 ? "template" : "templates"}`
          }
          footer={
            filteredTemplates.length > 0 ? (
              <Pagination meta={meta} onPageChange={setPage} />
            ) : undefined
          }
        >
          {filteredTemplates.length > 0 ? (
            <TemplateTable
              templates={pageItems}
              getEditHref={(id) => `/coordinator/schedules/${id}`}
            />
          ) : (
            <ListEmptyState
              message={
                isFiltering
                  ? "No templates match these filters."
                  : "No templates yet for the current term. Create the first one."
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

import * as React from "react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import {
  countActiveTemplateFilters,
  EMPTY_TEMPLATE_FILTERS,
  fetchOfferingOptions,
  fetchTemplates,
  filterTemplates,
  SchedulePreview,
  TemplateFilterFields,
  TemplateTable,
  type TemplateFilters,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

export function ScheduleTemplatesPage() {
  const { state, reload } = useApiResource(fetchTemplates);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [filters, setFilters] = React.useState<TemplateFilters>(
    EMPTY_TEMPLATE_FILTERS,
  );

  const templates = state.status === "ready" ? state.data : [];
  const filteredTemplates = filterTemplates(templates, searchTerm, filters);
  const activeCount = countActiveTemplateFilters(searchTerm, filters);
  const isFiltering = activeCount > 0;

  const changeFilters = (changes: Partial<TemplateFilters>) =>
    setFilters((current) => ({ ...current, ...changes }));
  const clearAll = () => {
    setSearchTerm("");
    setFilters(EMPTY_TEMPLATE_FILTERS);
  };

  const selected =
    state.status === "ready"
      ? state.data.find((template) => template._id === selectedId)
      : undefined;
  const parts =
    selected && options.status === "ready"
      ? options.data.flatMap((option) => {
          const entry = selected.entries.find(
            (e) => e.offering === option.offering,
          );
          return entry
            ? [
                {
                  option,
                  slotIds: [
                    entry.lectureSlot,
                    entry.tutorialSlot,
                    entry.labSlot,
                  ],
                },
              ]
            : [];
        })
      : [];

  return (
    <div className="flex min-h-0 flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      <PageHeader
        title="Schedule templates"
        description="Each template belongs to a group schedule and adds that group's tutorials and labs. Students are assigned to a template."
        action={
          <Button render={<Link to="/coordinator/schedule-templates/new" />}>
            New template
          </Button>
        }
      />

      {state.status === "ready" && templates.length > 0 && (
        <SearchFilterBar
          searchValue={searchTerm}
          onSearch={setSearchTerm}
          searchLabel="Search templates"
          placeholder="Search by major, semester, group or template"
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

      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading templates"
      >
        {() =>
          templates.length > 0 ? (
            <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
              {filteredTemplates.length > 0 ? (
                <TemplateTable
                  templates={filteredTemplates}
                  search={searchTerm}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  getEditHref={(id) => `/coordinator/schedule-templates/${id}`}
                />
              ) : (
                <ListPanel title="Schedule templates" isTitleVisible={false}>
                  <ListEmptyState
                    message={
                      isFiltering
                        ? "No templates match these filters."
                        : "No templates to show."
                    }
                  >
                    {isFiltering && (
                      <Button size="lg" onClick={clearAll}>
                        Clear filters
                      </Button>
                    )}
                  </ListEmptyState>
                </ListPanel>
              )}
              <SchedulePreview
                parts={parts}
                emptyText={
                  selected
                    ? "This template has no sessions yet."
                    : "Select a template to see its schedule."
                }
              />
            </div>
          ) : (
            <Alert variant="info">
              No templates yet for the current term. Create a group schedule
              first, then add its templates.
            </Alert>
          )
        }
      </ResourceContent>
    </div>
  );
}

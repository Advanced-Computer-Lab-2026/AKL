import * as React from "react";
import { Link } from "react-router";
import { Alert } from "@/components/Alert";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import {
  fetchOfferingOptions,
  fetchTemplates,
  SchedulePreview,
  TemplateTable,
  templateParts,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useClientPagination } from "@/hooks/useClientPagination";

export function ScheduleTemplatesPage() {
  const { state, reload } = useApiResource(fetchTemplates);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const templates = state.status === "ready" ? state.data : [];
  const { pageItems: visibleTemplates, meta, setPage, setPageSize } =
    useClientPagination(templates);
  const selected = templates.find((template) => template._id === selectedId);
  const parts =
    selected && options.status === "ready"
      ? templateParts(selected, options.data)
      : [];

  return (
    <div className="flex min-h-0 flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      <PageHeader
        title="Schedule Templates"
        description="Each template belongs to a group schedule and adds that group's tutorials and labs. Students are assigned to a template."
        action={
          <Button render={<Link to="/coordinator/schedule-templates/new" />}>
            New template
          </Button>
        }
      />

      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading templates"
      >
        {(templates) =>
          templates.length > 0 ? (
            <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
              <div className="flex min-h-0 flex-col gap-3">
                <TemplateTable
                  templates={visibleTemplates}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  getEditHref={(id) => `/coordinator/schedule-templates/${id}`}
                />
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
              <SchedulePreview
                untitled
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

import * as React from "react";
import { Link } from "react-router";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_TEMPLATE_SORT,
  deleteTemplate,
  fetchOfferingOptions,
  fetchTemplatesPage,
  SchedulePreview,
  TemplateTable,
  templateParts,
  type ScheduleTemplate,
} from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { useServerSortedPage } from "@/hooks/useServerSortedPage";

export function ScheduleTemplatesPage() {
  const { token } = useAuth();
  const { state, reload, sort, setSort, setPage, setPageSize } =
    useServerSortedPage(fetchTemplatesPage, DEFAULT_TEMPLATE_SORT);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [pendingDelete, setPendingDelete] =
    React.useState<ScheduleTemplate | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const confirmDelete = async () => {
    if (!token || !pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteTemplate(token, pendingDelete._id);
      if (selectedId === pendingDelete._id) setSelectedId(null);
      setPendingDelete(null);
      reload();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete the template.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const templates = state.status === "ready" ? state.data.items : [];
  const selected = templates.find((template) => template._id === selectedId);
  const parts =
    selected && options.status === "ready"
      ? templateParts(selected, options.data)
      : [];

  return (
    <div className="flex min-h-0 flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      <PageHeader
        title="Template Schedules"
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
        {({ items, meta }) =>
          meta.total > 0 ? (
            <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
              <div className="flex min-h-0 flex-col gap-3">
                <TemplateTable
                  templates={items}
                  sort={sort}
                  onSortChange={setSort}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  getEditHref={(id) => `/coordinator/schedule-templates/${id}`}
                  onDelete={(template) => {
                    setDeleteError(null);
                    setPendingDelete(template);
                  }}
                  footer={
                    <Pagination
                      meta={meta}
                      onPageChange={setPage}
                      onPageSizeChange={setPageSize}
                    />
                  }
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

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete tutorial?"
        description={`Tutorial ${pendingDelete?.templateIdentifier ?? ""} will be deleted. This can't be undone.`}
        confirmLabel="Delete tutorial"
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

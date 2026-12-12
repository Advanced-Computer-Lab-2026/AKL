import { CalendarDays } from "lucide-react";
import * as React from "react";
import { Link } from "react-router";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import {
  DemoModeButton,
  DemoSchedulesView,
  GenerateSchedulesButton,
  useDemoSchedules,
  countActiveTemplateFilters,
  DEFAULT_TEMPLATE_SORT,
  deleteTemplate,
  EMPTY_TEMPLATE_FILTERS,
  fetchOfferingOptions,
  fetchTemplatesPage,
  filterTemplates,
  SchedulePreview,
  TemplateFilterFields,
  TemplateTable,
  templateParts,
  type ScheduleTemplate,
  type TemplateFilters,
} from "@/features/schedule";
import { useAssistantFilterListener } from "@/features/assistant";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { useServerSortedPage } from "@/hooks/useServerSortedPage";
import { revealStackedPreview } from "@/lib/utils";

export function ScheduleTemplatesPage() {
  const { token } = useAuth();
  const { isOn: isDemo } = useDemoSchedules();
  const { state, reload, sort, setSort, setPage, setPageSize } =
    useServerSortedPage(fetchTemplatesPage, DEFAULT_TEMPLATE_SORT);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [searchTerm, setSearchTerm] = React.useState("");
  const [filters, setFilters] = React.useState<TemplateFilters>(
    EMPTY_TEMPLATE_FILTERS,
  );
  const activeCount = countActiveTemplateFilters(searchTerm, filters);

  useAssistantFilterListener("/coordinator/schedule-templates", (detail) => {
    if (detail.clear) {
      setSearchTerm("");
      setFilters(EMPTY_TEMPLATE_FILTERS);
      return;
    }
    if (typeof detail.search === "string") {
      setSearchTerm(detail.search);
    }
    if (detail.filters) {
      const toArr = (v: unknown) =>
        Array.isArray(v)
          ? v.map(String)
          : typeof v === "string" && v.trim()
            ? v.split(",").map((s) => s.trim())
            : undefined;
      setFilters((current) => ({
        ...current,
        ...(toArr(detail.filters?.major)
          ? { major: toArr(detail.filters?.major) as TemplateFilters["major"] }
          : {}),
        ...(toArr(detail.filters?.semester)
          ? {
              semester: toArr(
                detail.filters?.semester,
              ) as TemplateFilters["semester"],
            }
          : {}),
        ...(toArr(detail.filters?.status)
          ? {
              status: toArr(
                detail.filters?.status,
              ) as TemplateFilters["status"],
            }
          : {}),
      }));
    }
  });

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
    <div className="flex min-h-0 flex-1 flex-col gap-6 xl:h-[calc(100svh-6.75rem)]">
      <PageHeader
        title="Template Schedules"
        description="Each template belongs to a group schedule and adds that group's tutorials and labs. Students are assigned to a template."
        action={
          <div className="flex flex-wrap gap-2">
            <DemoModeButton />
            <GenerateSchedulesButton mode="templates" onGenerated={reload} />
            {!isDemo && (
              <Button
                render={<Link to="/coordinator/schedule-templates/new" />}
              >
                New template
              </Button>
            )}
          </div>
        }
      />

      {isDemo && <DemoSchedulesView mode="templates" />}

      {!isDemo && (
        <ResourceContent
          state={state}
          onRetry={reload}
          loadingLabel="Loading templates"
        >
          {({ items, meta }) => {
            const filteredItems = filterTemplates(items, searchTerm, filters);
            return (
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <SearchFilterBar
                  searchValue={searchTerm}
                  onSearch={setSearchTerm}
                  searchLabel="Search templates"
                  placeholder="Search by major, semester, group, or template name"
                  filters={{
                    activeCount,
                    onClear: () => {
                      setSearchTerm("");
                      setFilters(EMPTY_TEMPLATE_FILTERS);
                    },
                    panel: (
                      <TemplateFilterFields
                        templates={items}
                        value={filters}
                        onChange={(changes) =>
                          setFilters((prev) => ({ ...prev, ...changes }))
                        }
                      />
                    ),
                  }}
                />

                {meta.total > 0 && filteredItems.length > 0 ? (
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
                    <div className="flex min-h-0 flex-col gap-3">
                      <TemplateTable
                        templates={filteredItems}
                        search={searchTerm}
                        sort={sort}
                        onSortChange={setSort}
                        selectedId={selectedId}
                        onSelect={(id) => {
                          setSelectedId(id);
                          revealStackedPreview("template-schedule-preview");
                        }}
                        getEditHref={(id) =>
                          `/coordinator/schedule-templates/${id}`
                        }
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
                      id="template-schedule-preview"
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
                  <ListEmptyState
                    size="page"
                    icon={CalendarDays}
                    message={
                      meta.total > 0
                        ? "No templates match your search or filters."
                        : "No templates yet for the current term. Create a group schedule first, then add its templates."
                    }
                    className="m-0 rounded-2xl border border-border bg-card"
                  />
                )}
              </div>
            );
          }}
        </ResourceContent>
      )}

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

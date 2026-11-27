import { BookOpen } from "lucide-react";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { countActiveFilters, hasActiveFilters } from "../filters";
import { useCourseActions } from "../hooks/useCourseActions";
import { useCourseList } from "../hooks/useCourseList";
import { CourseDetailsDialog } from "./CourseDetailsDialog";
import { CourseFilterFields } from "./CourseFilterFields";
import { CourseTable } from "./CourseTable";
import React from "react";

interface CourseCatalogueProps {
  /** Builds the edit link for a course. */
  getEditHref: (courseId: string) => string;
  /** Number of courses requested per page. */
  pageSize?: number;
}

/** The administrator's catalogue: search, filters, the course table and its dialogs. */
export function CourseCatalogue({
  getEditHref,
  pageSize: initialPageSize,
}: CourseCatalogueProps) {
  const [pageSize, setPageSize] = React.useState(
    initialPageSize ?? DEFAULT_LIST_PAGE_SIZE,
  );
  const list = useCourseList(pageSize);
  const actions = useCourseActions(list.reload);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <SearchFilterBar
        searchValue={list.filters.search}
        onSearch={(search) => list.changeFilters({ search })}
        searchLabel="Search courses"
        placeholder="Search by course code or name"
        filters={{
          // The search counts as one active filter, as on the other lists.
          activeCount: countActiveFilters(list.filters),
          onClear: list.clearFilters,
          panel: (
            <CourseFilterFields
              filters={list.filters}
              onChange={list.changeFilters}
            />
          ),
        }}
      />

      <div aria-live="polite">
        {actions.restoreError && <Alert>{actions.restoreError}</Alert>}
      </div>

      <ResourceContent
        state={list.state}
        onRetry={list.reload}
        loadingLabel="Loading courses"
      >
        {({ items, meta }) =>
          items.length > 0 ? (
            <ListPanel
              title=""
              isTitleVisible={false}
              description={`${meta.total} ${meta.total === 1 ? "course" : "courses"}`}
              footer={
                <Pagination
                  meta={meta}
                  onPageChange={list.setPage}
                  onPageSizeChange={(nextPageSize) => {
                    setPageSize(nextPageSize);
                    list.setPage(1);
                  }}
                />
              }
            >
              <CourseTable
                courses={items}
                search={list.filters.search}
                getEditHref={getEditHref}
                onView={actions.setViewing}
                onDelete={actions.askToDelete}
                onRestore={(course) => void actions.restore(course)}
              />
            </ListPanel>
          ) : (
            <ListPanel
              title="Courses"
              isTitleVisible={false}
              className="flex-1"
            >
              <ListEmptyState
                size="page"
                icon={BookOpen}
                message={
                  hasActiveFilters(list.filters)
                    ? "No courses match these filters."
                    : "The catalogue is empty. Create the first course."
                }
              >
                {hasActiveFilters(list.filters) && (
                  <Button size="lg" onClick={list.clearFilters}>
                    Clear filters
                  </Button>
                )}
              </ListEmptyState>
            </ListPanel>
          )
        }
      </ResourceContent>

      <CourseDetailsDialog
        course={actions.viewing}
        onClose={() => actions.setViewing(null)}
      />
      <ConfirmDialog
        open={actions.deleting !== null}
        onOpenChange={(open) => !open && actions.cancelDelete()}
        title={`Delete ${actions.deleting?.code ?? "course"}?`}
        description="The course is removed from the catalogue and can't be added to new schedules."
        confirmLabel="Delete course"
        isBusy={actions.isDeleting}
        error={actions.deleteError}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}

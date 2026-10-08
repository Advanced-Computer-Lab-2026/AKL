import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";

import { hasActiveFilters } from "../filters";
import { useCourseActions } from "../hooks/useCourseActions";
import { useCourseList } from "../hooks/useCourseList";
import { CourseDetailsDialog } from "./CourseDetailsDialog";
import { CourseFiltersBar } from "./CourseFiltersBar";
import { CourseTable } from "./CourseTable";

interface CourseCatalogueProps {
  /** Builds the edit link for a course. */
  getEditHref: (courseId: string) => string;
}

/** The administrator's catalogue: search, filters, the course table and its dialogs. */
export function CourseCatalogue({ getEditHref }: CourseCatalogueProps) {
  const list = useCourseList();
  const actions = useCourseActions(list.reload);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <SectionCard title="Find courses" className="shrink-0">
        <CourseFiltersBar
          filters={list.filters}
          onChange={list.changeFilters}
          onClear={list.clearFilters}
        />
      </SectionCard>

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
            <SectionCard title="Courses">
              <div className="flex min-h-0 flex-col gap-4">
                <CourseTable
                  courses={items}
                  getEditHref={getEditHref}
                  onView={actions.setViewing}
                  onDelete={actions.askToDelete}
                  onRestore={(course) => void actions.restore(course)}
                />
                <Pagination meta={meta} onPageChange={list.setPage} />
              </div>
            </SectionCard>
          ) : (
            <Alert variant="info">
              {hasActiveFilters(list.filters)
                ? "No courses match these filters."
                : "The catalogue is empty. Create the first course."}
            </Alert>
          )
        }
      </ResourceContent>

      <CourseDetailsDialog
        course={actions.viewing}
        onClose={() => actions.setViewing(null)}
        editHref={getEditHref}
      />
      <ConfirmDialog
        open={actions.deleting !== null}
        onOpenChange={(open) => !open && actions.cancelDelete()}
        title={`Delete ${actions.deleting?.code ?? "course"}?`}
        description="The course is removed from the catalogue and can't be added to new schedules. You can restore it later."
        confirmLabel="Delete course"
        isBusy={actions.isDeleting}
        error={actions.deleteError}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}

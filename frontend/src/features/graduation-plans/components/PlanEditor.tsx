import * as React from "react";

import { Alert } from "@/components/Alert";
import { ListPanel } from "@/components/ListPanel";
import { StatusPill } from "@/components/StatusPill";
import { Pagination } from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { useClientPagination } from "@/hooks/useClientPagination";
import { formatTerm } from "@/features/advising-students/labels";
import { cn } from "@/lib/utils";

import type { StudentGraduationPlan } from "../api";
import { CoursePicker } from "./CoursePicker";
import {
  READINESS_LABEL,
  READINESS_TONE,
  readinessReason,
} from "./ReadinessBadge";

interface PlanEditorProps {
  data: StudentGraduationPlan;
  isSaving: boolean;
  errorMessage: string | null;
  /** When the plan was last saved in this visit (ms). */
  savedAt: number | null;
  /** Called with the chosen course ids. */
  onSave: (courseIds: string[]) => void;
  /** Asks to delete the draft (the page confirms first). */
  onDelete: () => void;
  /** Draws the page header, with the term in the middle, level with the student's name. */
  renderHeader: (center: React.ReactNode) => React.ReactNode;
}

/**
 * Picks the courses of the student's next term and counts their hours against
 * the allowance. Going over is allowed in a draft; only submitting will need it to fit.
 */
export function PlanEditor({
  data,
  isSaving,
  errorMessage,
  savedAt,
  onSave,
  onDelete,
  renderHeader,
}: PlanEditorProps) {
  const { readiness, plan } = data;
  const savedCourseIds = plan?.courseIds ?? [];
  const [selected, setSelected] = React.useState(() => new Set(savedCourseIds));
  const { pageItems, meta, setPage, setPageSize } = useClientPagination(
    readiness.courses,
  );
  const [isDirty, setIsDirty] = React.useState(plan === null);

  // Leaving with ticks that were not saved would lose them silently.
  React.useEffect(() => {
    if (!isDirty || plan === null) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, plan]);

  const hours = readiness.courses
    .filter((course) => selected.has(course.courseId))
    .reduce((total, course) => total + course.creditHours, 0);
  const limit = readiness.allowedHours;
  const overBy = limit === null ? 0 : Math.max(0, hours - limit);
  const share = limit ? Math.min(100, (hours / limit) * 100) : 0;
  const canEdit = plan === null || plan.status === "DRAFT";
  // Ticks that differ from what was last saved (or from none, for a new plan).
  const hasChanges =
    selected.size !== savedCourseIds.length ||
    savedCourseIds.some((id) => !selected.has(id));

  const toggle = (courseId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(courseId)) next.add(courseId);
      return next;
    });
    setIsDirty(true);
  };

  /** Drops the unsaved ticks and goes back to what was last saved. */
  const cancel = () => {
    setSelected(new Set(savedCourseIds));
    setIsDirty(plan === null);
  };

  const savedStatus = isDirty
    ? plan
      ? "Unsaved changes"
      : "Not created yet"
    : savedAt !== null
      ? `Private draft · saved at ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      : "Private draft · only you can see it";

  return (
    <div className="flex flex-col gap-5">
      {renderHeader(
        <div className="flex flex-col gap-1 sm:items-center">
          <h2 className="font-heading text-xl font-semibold">
            {formatTerm(readiness.targetTerm)}
          </h2>
          {canEdit && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground sm:justify-center">
              {readiness.status !== "READY" && (
                <StatusPill tone={READINESS_TONE[readiness.status]}>
                  {READINESS_LABEL[readiness.status]}
                </StatusPill>
              )}
              <span role="status">{savedStatus}</span>
            </p>
          )}
          {canEdit && readinessReason(readiness) && (
            <p className="text-xs text-muted-foreground">
              {readinessReason(readiness)}
            </p>
          )}
        </div>,
      )}

      {!canEdit && (
        <Alert variant="info">
          This plan was submitted, so it can no longer be edited.
        </Alert>
      )}
      {errorMessage && <Alert>{errorMessage}</Alert>}

      <ListPanel
        title="Remaining courses"
        description={`${selected.size} of ${readiness.courses.length} in plan`}
        aside={
          <div
            className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2"
            aria-live="polite"
          >
            {overBy > 0 && canEdit && (
              <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
                {overBy} h over the limit. A draft can be saved, but not
                submitted.
              </span>
            )}
            <span className="block h-2 w-40 overflow-hidden rounded-full bg-border">
              <span
                className={cn(
                  "block h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none",
                  overBy > 0 && "bg-destructive",
                )}
                style={{ width: `${share}%` }}
              />
            </span>
            <span
              className={cn(
                "text-sm font-semibold tabular-nums",
                overBy > 0 && "text-destructive",
              )}
            >
              {hours} of {limit ?? "—"} h
            </span>
          </div>
        }
        footer={
          <Pagination
            meta={meta}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      >
        <CoursePicker
          courses={pageItems}
          selected={selected}
          canEdit={canEdit}
          onToggle={toggle}
        />
      </ListPanel>

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {plan ? (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              disabled={isSaving}
              onClick={onDelete}
            >
              Delete draft
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-3">
            {hasChanges && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isSaving}
                onClick={cancel}
              >
                Cancel
              </Button>
            )}
            <Button
              type="button"
              size="lg"
              disabled={isSaving}
              onClick={() => onSave([...selected])}
            >
              {isSaving ? "Saving…" : plan ? "Save draft" : "Create plan"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

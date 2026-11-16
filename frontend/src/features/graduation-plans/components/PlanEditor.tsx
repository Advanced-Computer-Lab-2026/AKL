import * as React from "react";
import { Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Pagination } from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { CourseViewSwitcher } from "@/features/academic-history/components/CourseViewSwitcher";
import { useClientPagination } from "@/hooks/useClientPagination";
import { cn } from "@/lib/utils";

import type { PlanAssignment, PlanTerm, StudentGraduationPlan } from "../api";
import {
  dropBrokenAssignments,
  missingPrerequisites,
  rankInTerm,
  termHours,
  termKey,
  termName,
  toAssignmentMap,
  toAssignments,
  type AssignmentMap,
} from "../planRules";
import { PlanNote } from "./PlanNote";
import { PlanStatusPill, planStateOf } from "./PlanStatusPill";
import { TermCourses, type TermRow } from "./TermCourses";

interface PlanEditorProps {
  data: StudentGraduationPlan;
  isSaving: boolean;
  errorMessage: string | null;
  /** When the plan was last saved in this visit (ms). */
  savedAt: number | null;
  /** Called with every assigned course and its term. */
  onSave?: (assignments: PlanAssignment[]) => void;
  /** Asks to submit the plan with these assignments (the page confirms first). */
  onSubmit?: (assignments: PlanAssignment[]) => void;
  /** Asks to delete the draft (the page confirms first). */
  onDelete?: () => void;
  /**
   * The coordinator's review (Req 113): the plan is read-only and these
   * buttons (Accept, Reject) take the header's action spot.
   */
  reviewActions?: React.ReactNode;
  /** The term tab shown, kept by the page so a save doesn't jump back to the first term. */
  selectedTermKey: string | null;
  onSelectTerm: (key: string) => void;
  /**
   * Draws the page header, with the plan's year in the middle, level with the
   * student's name, and the draft's actions at the right.
   */
  renderHeader: (
    center: React.ReactNode,
    action?: React.ReactNode,
  ) => React.ReactNode;
}

const formatDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString([], {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

/** "Allowed: 24 h (standard for semester 9)", with approved extra hours when there are any. */
function allowedText(term: PlanTerm) {
  if (term.allowedHours === null) return "No standard allowance defined";
  return term.extraHours > 0
    ? `Allowed: ${term.allowedHours} h (${term.standardHours} standard + ${term.extraHours} approved extra)`
    : `Allowed: ${term.allowedHours} h (standard for semester ${term.semester})`;
}

/** The rows of one term, in order, with what locks each course and its notes. */
function rowsFor(
  data: StudentGraduationPlan,
  index: number,
  map: AssignmentMap,
): TermRow[] {
  const term = data.terms[index];
  const key = termKey(term);
  const registered: TermRow[] = term.registered.map((c) => ({
    kind: "registered",
    ...c,
  }));
  // Summer lists every remaining course not planned in another term; Winter and
  // Spring keep a course planned elsewhere, locked with where it went.
  const isSummer = term.season === "SUMMER";
  const planned = data.courses
    .filter((course) => course.offeredIn.includes(key))
    .filter((course) => {
      const assignedTo = map.get(course.courseId);
      return !isSummer || assignedTo === undefined || assignedTo === key;
    })
    .sort(
      (a, b) =>
        rankInTerm(a, term) - rankInTerm(b, term) ||
        a.courseCode.localeCompare(b.courseCode),
    )
    .map((course): TermRow => {
      const assignedTo = map.get(course.courseId);
      const elsewhere =
        assignedTo !== undefined && assignedTo !== key
          ? data.terms.find((t) => termKey(t) === assignedTo)
          : undefined;
      const missing = missingPrerequisites(course, index, map, data.terms);
      const notes: string[] = [];
      if (course.history === "FAILED") notes.push("Failed before");
      if (course.history === "UNATTENDED") {
        notes.push("Dropped for attendance before");
      }
      if (course.isMandatory) notes.push("Mandatory");
      if (!course.history && course.recommendedSemester === term.semester) {
        notes.push(`Usually taken in semester ${term.semester}`);
      }
      for (const p of course.prerequisites) {
        if (p.state === "FAILED") {
          notes.push(`Prerequisite ${p.courseCode} was failed`);
        }
        if (p.state === "IN_PROGRESS" && index > 0) {
          notes.push(`Prerequisite ${p.courseCode} is being taken now`);
        }
      }
      return {
        kind: "course",
        course,
        isChecked: assignedTo === key,
        lockedBecause: elsewhere
          ? `Planned in ${termName(elsewhere)}`
          : missing.length > 0
            ? `Take ${missing.map((p) => p.courseCode).join(", ")} first`
            : null,
        notes,
      };
    });
  return [...registered, ...planned];
}

interface TermPanelProps {
  rows: TermRow[];
  name: string;
  canEdit: boolean;
  onToggle: (courseId: string) => void;
}

/** One term's courses with their own pagination (reset when the term changes). */
function TermPanel({ rows, name, canEdit, onToggle }: TermPanelProps) {
  const { pageItems, meta, setPage, setPageSize } = useClientPagination(rows);
  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        None of the student's remaining courses is offered in {name}.
      </p>
    );
  }
  return (
    <>
      <TermCourses
        rows={pageItems}
        termName={name}
        canEdit={canEdit}
        onToggle={onToggle}
      />
      <Pagination
        meta={meta}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </>
  );
}

/**
 * Shows the term in progress, fixed to its processed schedule, and assigns the
 * student's remaining courses to the three terms after it, one term at a time.
 * Saving is refused only when a term is above the 34-hour maximum; submitting
 * also needs every remaining course assigned.
 */
export function PlanEditor({
  data,
  isSaving,
  errorMessage,
  savedAt,
  onSave,
  onSubmit,
  onDelete,
  selectedTermKey,
  onSelectTerm,
  renderHeader,
  reviewActions,
}: PlanEditorProps) {
  const isReview = reviewActions !== undefined;
  const {
    plan,
    terms,
    courses,
    maxTermHours,
    scheduleProcessed,
    scheduleReopened,
  } = data;
  const idPrefix = React.useId();
  const plannedKeys = new Set(terms.filter((t) => !t.isCurrent).map(termKey));
  const courseIds = new Set(courses.map((c) => c.courseId));
  // Only what still fits the plan: a planned term and a remaining course.
  const savedAssignments = (plan?.assignments ?? []).filter(
    (a) => plannedKeys.has(termKey(a)) && courseIds.has(a.courseId),
  );
  const [assignments, setAssignments] = React.useState(() =>
    toAssignmentMap(savedAssignments),
  );
  const firstPlanned = terms.find((t) => !t.isCurrent) ?? terms[0];
  const selectedKey =
    selectedTermKey && terms.some((t) => termKey(t) === selectedTermKey)
      ? selectedTermKey
      : termKey(firstPlanned);
  const [dropped, setDropped] = React.useState<string[]>([]);

  const state = planStateOf(plan);
  const isDraft = plan === null || plan.status === "DRAFT";
  const canEdit = !isReview && scheduleProcessed && isDraft;
  const saved = toAssignmentMap(savedAssignments);
  const hasChanges =
    saved.size !== assignments.size ||
    [...assignments].some(([id, key]) => saved.get(id) !== key);

  // Leaving with changes that were not saved would lose them silently.
  React.useEffect(() => {
    if (!hasChanges) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  const hours = terms.map((term) => termHours(term, courses, assignments));
  const index = Math.max(
    0,
    terms.findIndex((term) => termKey(term) === selectedKey),
  );
  const term = terms[index];
  const isFixedTerm = term.isCurrent;
  const selectedHours = hours[index];
  const limit = term.allowedHours;
  const isOverMax = selectedHours > maxTermHours;
  const isOverAllowed = limit !== null && selectedHours > limit;

  const toggle = (courseId: string) => {
    const next = new Map(assignments);
    if (next.get(courseId) === selectedKey) next.delete(courseId);
    else next.set(courseId, selectedKey);
    setDropped(dropBrokenAssignments(next, courses, terms));
    setAssignments(next);
  };

  /** Drops the unsaved changes and goes back to what was last saved. */
  const cancel = () => {
    setAssignments(toAssignmentMap(savedAssignments));
    setDropped([]);
  };

  /** The first planned term above 34 hours, which blocks saving and submitting. */
  const overMaxTerm = () => {
    const over = terms.findIndex(
      (t, i) => !t.isCurrent && hours[i] > maxTermHours,
    );
    return over === -1 ? null : terms[over];
  };

  const save = () => {
    const over = overMaxTerm();
    if (over) {
      toast.error(
        `Can't save the draft: ${termName(over)} is over the ${maxTermHours}-hour limit.`,
      );
      return;
    }
    onSave?.(toAssignments(assignments, terms));
  };

  const unassigned = courses.length - assignments.size;
  const submit = () => {
    const over = overMaxTerm();
    if (over) {
      toast.error(
        `Can't submit: ${termName(over)} is over the ${maxTermHours}-hour limit.`,
      );
      return;
    }
    if (unassigned > 0) {
      toast.error(
        `Can't submit yet: assign every remaining course to a term first (${unassigned} left).`,
      );
      return;
    }
    onSubmit?.(toAssignments(assignments, terms));
  };

  const savedTime =
    savedAt === null
      ? null
      : new Date(savedAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
  const statusLine = (() => {
    if (isReview) {
      const by = plan?.submittedBy ? ` by ${plan.submittedBy.fullName}` : "";
      return `Submitted ${formatDate(plan?.submittedAt) ?? ""}${by}`.trim();
    }
    if (state === "SUBMITTED") {
      const by =
        isReview && plan?.submittedBy ? ` by ${plan.submittedBy.fullName}` : "";
      return `Submitted ${formatDate(plan?.submittedAt) ?? ""}${by}`.trim();
    }
    if (state === "ACCEPTED") {
      return `Accepted ${formatDate(plan?.decision?.decidedAt) ?? ""}`.trim();
    }
    if (!plan) return "Not created yet";
    if (hasChanges) return "Unsaved changes";
    return savedTime
      ? `Private draft · saved at ${savedTime}`
      : "Private draft · only you can see it";
  })();

  const views = terms.map((t) => ({
    id: termKey(t),
    label: t.isCurrent ? `${termName(t)} (current)` : termName(t),
    count:
      t.registered.length +
      [...assignments.values()].filter((key) => key === termKey(t)).length,
  }));
  const planned = terms.filter((t) => !t.isCurrent);
  const share = Math.min(100, (selectedHours / maxTermHours) * 100);
  const limitMark =
    limit === null ? null : Math.min(100, (limit / maxTermHours) * 100);

  return (
    <div className="flex flex-col gap-5">
      {renderHeader(
        <div className="flex flex-col gap-1.5 xl:items-center">
          <h2 className="font-heading text-xl font-semibold">
            {termName(planned[0])} – {termName(planned[planned.length - 1])}
          </h2>
          <div className="flex flex-wrap items-center gap-2 xl:justify-center">
            <PlanStatusPill
              state={state}
              label={isReview && state === "REJECTED" ? "Rejected" : undefined}
            />
            <p role="status" className="text-sm text-muted-foreground">
              {statusLine}
            </p>
          </div>
        </div>,
        isReview ? (
          reviewActions
        ) : isDraft && plan ? (
          <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isSaving}
              onClick={onDelete}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 data-icon="inline-start" aria-hidden="true" />
              Delete draft
            </Button>
            {canEdit && (
              <Button
                type="button"
                size="lg"
                disabled={isSaving}
                onClick={submit}
              >
                <Send data-icon="inline-start" aria-hidden="true" />
                {state === "REJECTED" ? "Submit again" : "Submit plan"}
              </Button>
            )}
          </div>
        ) : undefined,
      )}

      {!isReview && !scheduleProcessed && isDraft && (
        <Alert variant="info">
          {scheduleReopened
            ? "This term's schedule was reopened and isn't finalized yet. A graduation plan can be made once it's finalized again."
            : `This term's schedule isn't finalized yet. A graduation plan can be ${plan ? "changed or submitted" : "made"} once it is.`}
        </Alert>
      )}
      {state === "SUBMITTED" && !isReview && (
        <Alert variant="info">
          Waiting for the coordinator's decision. The plan can't be changed
          until then.
        </Alert>
      )}
      {state === "ACCEPTED" && (
        <PlanNote tone="green">
          The coordinator accepted this plan, so it can no longer be changed.
          {plan?.decision?.note && (
            <span className="mt-1 block">
              <span className="font-semibold">Coordinator's note:</span>{" "}
              {plan.decision.note}
            </span>
          )}
        </PlanNote>
      )}
      {state === "REJECTED" && (
        <PlanNote tone="red">
          The coordinator rejected this plan
          {plan?.decision?.decidedAt
            ? ` on ${formatDate(plan.decision.decidedAt)}`
            : ""}
          {isReview
            ? ". It went back to the advisor as a draft."
            : ". Fix it and submit it again."}
          {plan?.decision?.note && (
            <span className="mt-1 block">
              <span className="font-semibold">Coordinator's note:</span>{" "}
              {plan.decision.note}
            </span>
          )}
        </PlanNote>
      )}
      {errorMessage && <Alert>{errorMessage}</Alert>}

      <section
        aria-label="Graduation plan terms"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CourseViewSwitcher
            label="Terms"
            views={views}
            selected={selectedKey}
            onSelect={onSelectTerm}
            idPrefix={idPrefix}
          />
          <p className="text-sm text-muted-foreground tabular-nums">
            {assignments.size} of {courses.length} remaining courses assigned
          </p>
        </div>

        <div
          id={`${idPrefix}-panel`}
          role="tabpanel"
          aria-labelledby={`${idPrefix}-tab-${selectedKey}`}
          className="flex flex-col gap-4"
        >
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-2"
            aria-live="polite"
          >
            <span className="relative block h-2 w-full max-w-72 min-w-40 flex-1 overflow-hidden rounded-full bg-border">
              <span
                className={cn(
                  "block h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none",
                  isOverAllowed && "bg-[var(--jd-apricot-300)]",
                  isOverMax && "bg-destructive",
                )}
                style={{ width: `${share}%` }}
              />
              {limitMark !== null && limitMark < 100 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px bg-foreground/40"
                  style={{ left: `${limitMark}%` }}
                />
              )}
            </span>
            <span
              className={cn(
                "text-sm font-semibold tabular-nums",
                isOverAllowed && "text-[var(--jd-apricot-500)]",
                isOverMax && "text-destructive",
              )}
            >
              {selectedHours} of {maxTermHours} h max
            </span>
            <span className="text-sm text-muted-foreground">
              {isFixedTerm
                ? `${allowedText(term)} · from this term's finalized schedule`
                : allowedText(term)}
            </span>
            {isOverMax && (
              <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
                Over the {maxTermHours}-hour maximum. The draft can't be saved.
              </span>
            )}
          </div>

          {dropped.length > 0 && (
            <Alert variant="info">
              {dropped.join(", ")} {dropped.length === 1 ? "was" : "were"}{" "}
              unassigned, because a prerequisite is no longer in an earlier
              term.
            </Alert>
          )}

          <TermPanel
            key={selectedKey}
            rows={rowsFor(data, index, assignments)}
            name={termName(term)}
            canEdit={canEdit && !isFixedTerm}
            onToggle={toggle}
          />
        </div>
      </section>

      {/* Unsaved work: a bar that stays at the bottom of the screen until it's saved or cancelled. */}
      {canEdit && (hasChanges || !plan) && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-card-foreground shadow-[0_6px_20px_-6px_rgb(69_54_45/0.25)]"
        >
          <p className="text-sm text-muted-foreground">
            {plan
              ? "You have unsaved changes."
              : "This plan isn't saved yet. Create a draft to keep it."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button type="button" size="lg" disabled={isSaving} onClick={save}>
              {isSaving ? "Saving…" : plan ? "Save draft" : "Create draft"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

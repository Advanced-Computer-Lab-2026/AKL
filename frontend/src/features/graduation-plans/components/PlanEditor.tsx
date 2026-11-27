import * as React from "react";
import { Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

import type {
  PlanDraft,
  PlanStructure,
  PlanTermRef,
  StudentGraduationPlan,
} from "../api";
import {
  dropBrokenAssignments,
  includedTerms,
  lastPlannedIndex,
  termSaveLimits,
  termHours,
  termKey,
  termLimits,
  termName,
  toAssignmentMap,
  toAssignments,
} from "../planRules";
import { PlanNote } from "./PlanNote";
import { PlanStatusPill, planStateOf } from "./PlanStatusPill";
import { TermHoursBar } from "./TermHoursBar";
import { TermPanel, rowsFor } from "./TermPanel";
import { TermTimeline, type TimelineTerm } from "./TermTimeline";
import { formatDate as formatDay, formatTime } from "@/lib/dateTime";

interface PlanEditorProps {
  data: StudentGraduationPlan;
  isSaving: boolean;
  errorMessage: string | null;
  /** When the plan was last saved in this visit (ms). */
  savedAt: number | null;
  /** Called with every assigned course and the plan's optional terms. */
  onSave?: (draft: PlanDraft) => void;
  /** Asks to submit the plan as it is (the page confirms first). */
  onSubmit?: (draft: PlanDraft) => void;
  /** Asks to delete the draft (the page confirms first). */
  onDelete?: () => void;
  /**
   * The coordinator's review (Req 113): the plan is read-only and these
   * buttons (Accept, Reject) take the header's action spot.
   */
  reviewActions?: React.ReactNode;
  /** The term shown, kept by the page so a save doesn't jump back to the first term. */
  selectedTermKey: string | null;
  onSelectTerm: (key: string) => void;
  /**
   * Draws the page header, with the estimated graduation in the middle, level
   * with the student's name, and the draft's actions at the right.
   */
  renderHeader: (
    center: React.ReactNode,
    action?: React.ReactNode,
  ) => React.ReactNode;
}

const formatDate = (iso: string | null | undefined) =>
  iso ? formatDay(iso) : null;

/** "DMET 1001 is" or "5 courses are": a long list of codes would be unreadable in a popup. */
const unassignedPhrase = (codes: readonly string[]) =>
  codes.length === 1 ? `${codes[0]} is` : `${codes.length} courses are`;

const sameStructure = (a: PlanStructure, b: PlanStructure) =>
  a.extraTerms === b.extraTerms &&
  a.summers.length === b.summers.length &&
  a.summers.every((year) => b.summers.includes(year));

/**
 * The student's graduation plan: the term in progress, fixed to its processed
 * schedule, and every term after it up to semester 10, with Summers and later
 * terms added as needed. Remaining courses are assigned one term at a time.
 * Saving is refused only when a term is above its limit; submitting also needs
 * the draft saved and every remaining course assigned.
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
  const { plan, terms, courses, scheduleProcessed, scheduleReopened } = data;
  const savedStructure: PlanStructure = {
    summers: plan?.summers ?? [],
    extraTerms: plan?.extraTerms ?? 0,
  };
  const plannedKeys = new Set(terms.filter((t) => !t.isCurrent).map(termKey));
  const courseIds = new Set(courses.map((c) => c.courseId));
  // Only what still fits the plan: a planned term and a remaining course.
  const savedAssignments = (plan?.assignments ?? []).filter(
    (a) => plannedKeys.has(termKey(a)) && courseIds.has(a.courseId),
  );
  const [assignments, setAssignments] = React.useState(() =>
    toAssignmentMap(savedAssignments),
  );
  const [structure, setStructure] = React.useState(savedStructure);

  const state = planStateOf(plan);
  const isDraft = plan === null || plan.status === "DRAFT";
  const canEdit = !isReview && scheduleProcessed && isDraft;
  const saved = toAssignmentMap(savedAssignments);
  const hasChanges =
    !sameStructure(structure, savedStructure) ||
    saved.size !== assignments.size ||
    [...assignments].some(([id, key]) => saved.get(id) !== key);

  // Leaving with changes that were not saved would lose them silently.
  React.useEffect(() => {
    if (!hasChanges) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  const included = includedTerms(terms, structure);
  const hours = terms.map((term) => termHours(term, courses, assignments));
  const limits = termLimits(data, hours, included);
  const last = lastPlannedIndex(hours, included);
  const firstPlanned = terms.findIndex((_, i) => i > 0 && included[i]);
  const selectedIndex = terms.findIndex(
    (t, i) => included[i] && termKey(t) === selectedTermKey,
  );
  const index =
    selectedIndex !== -1 ? selectedIndex : Math.max(0, firstPlanned);
  const term = terms[index];
  const selectedKey = termKey(term);

  const toggle = (courseId: string) => {
    const next = new Map(assignments);
    if (next.get(courseId) === selectedKey) next.delete(courseId);
    else next.set(courseId, selectedKey);
    const dropped = dropBrokenAssignments(next, courses, terms);
    if (dropped.length > 0) {
      toast.warning(
        `${unassignedPhrase(dropped)} unassigned again, because a prerequisite is no longer in an earlier term.`,
      );
    }
    setAssignments(next);
  };

  /** Applies new optional terms, unassigning the courses of any term that left the plan. */
  const applyStructure = (next: PlanStructure, removed?: PlanTermRef) => {
    const nowIncluded = includedTerms(terms, next);
    const keep = new Set(
      terms.filter((_, i) => nowIncluded[i]).map((t) => termKey(t)),
    );
    const map = new Map(assignments);
    const unassigned: string[] = [];
    for (const [courseId, key] of map) {
      if (!keep.has(key)) {
        map.delete(courseId);
        const code = courses.find((c) => c.courseId === courseId)?.courseCode;
        if (code) unassigned.push(code);
      }
    }
    unassigned.push(...dropBrokenAssignments(map, courses, terms));
    if (removed && unassigned.length > 0) {
      toast.warning(
        `${termName(removed)} was removed, so ${unassignedPhrase(unassigned)} unassigned again.`,
      );
    }
    setStructure(next);
    setAssignments(map);
  };

  const addSummer = (year: string) => {
    applyStructure({ ...structure, summers: [...structure.summers, year] });
    onSelectTerm(`SUMMER ${year}`);
  };

  const remove = (removed: PlanTermRef) =>
    applyStructure(
      removed.season === "SUMMER"
        ? {
            ...structure,
            summers: structure.summers.filter(
              (y) => y !== removed.academicYear,
            ),
          }
        : { ...structure, extraTerms: structure.extraTerms - 1 },
      removed,
    );

  // The next term after semester 10 that can be added, and the last one added.
  const nextTerm =
    terms.filter((t) => t.kind === "EXTRA")[structure.extraTerms] ?? null;
  const addTerm = () => {
    if (!nextTerm) return;
    applyStructure({ ...structure, extraTerms: structure.extraTerms + 1 });
    onSelectTerm(termKey(nextTerm));
  };
  const lastExtraIndex = terms.findLastIndex(
    (t, i) => t.kind === "EXTRA" && included[i],
  );

  const cancel = () => {
    setAssignments(toAssignmentMap(savedAssignments));
    setStructure(savedStructure);
  };

  /** The first planned term above its limit: its save limit (34 in a Winter or Spring) blocks saving, its limit for the last year blocks submitting. */
  const saveLimits = termSaveLimits(data, hours, included);
  const overLimit = (forSubmit = false) => {
    const caps = forSubmit ? limits : saveLimits;
    const over = terms.findIndex((_, i) => {
      const limit = caps[i];
      return i > 0 && limit !== null && hours[i] > limit;
    });
    return over === -1 ? null : { index: over, limit: caps[over] };
  };
  const draft = (): PlanDraft => ({
    assignments: toAssignments(assignments, terms),
    ...structure,
  });

  const save = () => {
    const over = overLimit();
    if (over !== null) {
      toast.error(
        `Can't save the draft: ${termName(terms[over.index])} is over the ${over.limit}-hour limit.`,
      );
      return;
    }
    onSave?.(draft());
  };

  // A course an approved exit exam covers needs no term (Reqs 103, 107).
  const coveredCourses = courses.filter((c) => c.hasExitExam);
  const unassignedCourses = courses.filter(
    (c) => !c.hasExitExam && !assignments.has(c.courseId),
  );
  const unassigned = unassignedCourses.length;
  const submit = () => {
    // Only the saved draft goes to the coordinator, so changes must be saved first.
    if (hasChanges) {
      toast.error("You have unsaved changes. Save the draft, then submit it.");
      return;
    }
    const over = overLimit(true);
    if (over !== null) {
      toast.error(
        `Can't submit: ${termName(terms[over.index])} is over the ${over.limit}-hour limit.`,
      );
      return;
    }
    if (unassigned > 0) {
      toast.error(
        `Can't submit yet: assign every remaining course to a term first (${unassigned} left).`,
      );
      return;
    }
    onSubmit?.(draft());
  };

  const savedTime = savedAt === null ? null : formatTime(savedAt);
  const statusLine = (() => {
    if (isReview || state === "SUBMITTED") {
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

  // Semester 10, and the Summer right after it, are on time; anything after is a delay.
  const lastSemester = terms.findLastIndex(
    (t) => t.kind === "BASE" || t.kind === "CURRENT",
  );
  const lastOnTime =
    terms[lastSemester + 1]?.season === "SUMMER"
      ? lastSemester + 1
      : lastSemester;
  const timeline: TimelineTerm[] = terms.map((t, i) => {
    const count =
      t.registered.length +
      [...assignments.values()].filter((key) => key === termKey(t)).length;
    const limit = limits[i];
    const overMax = i > 0 && limit !== null && hours[i] > limit;
    const overAllowed =
      i > 0 && t.allowedHours !== null && hours[i] > t.allowedHours;
    return {
      term: t,
      isIncluded: included[i],
      hours: hours[i],
      count,
      state: overMax ? "overMax" : overAllowed ? "overAllowed" : "ok",
      canAddSummer: t.kind === "SUMMER" && included[i - 1] === true,
      isRemovable: (t.kind === "SUMMER" && included[i]) || i === lastExtraIndex,
      isDelay: i > lastOnTime,
    };
  });

  return (
    <div className="flex flex-col gap-5">
      {renderHeader(
        <div className="flex flex-col gap-1.5 xl:items-center">
          <h2 className="font-heading text-xl font-semibold">
            {last > 0
              ? `Estimated graduation: ${termName(terms[last])}`
              : "No courses planned yet"}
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
        className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6"
      >
        <div className="flex flex-col gap-3">
          <TermTimeline
            items={timeline}
            selectedKey={selectedKey}
            onSelect={onSelectTerm}
            canEdit={canEdit}
            onAddSummer={addSummer}
            onRemove={remove}
            nextTerm={nextTerm}
            onAddTerm={addTerm}
          />
          <p className="text-sm text-muted-foreground tabular-nums">
            {assignments.size} of {courses.length} remaining courses assigned
          </p>
          {coveredCourses.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              {coveredCourses.map((c) => (
                <StatusPill key={c.courseId} tone="on" className="tabular-nums">
                  {c.courseCode}
                </StatusPill>
              ))}
              <span>
                {coveredCourses.length === 1 ? "is" : "are"} covered by an
                approved exit exam, so no term is needed.
              </span>
            </p>
          )}
        </div>

        {unassignedCourses.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-border pt-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Missing from plan ({unassignedCourses.length})
            </p>
            <ul
              aria-label="Courses missing from the graduation plan"
              className="flex flex-wrap gap-1.5"
            >
              {unassignedCourses.map((course) => (
                <li key={course.courseId} title={course.name}>
                  <StatusPill className="tabular-nums">
                    {course.courseCode}
                  </StatusPill>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div
          role="region"
          aria-label={termName(term)}
          className="flex flex-col gap-4 border-t border-border pt-5"
        >
          <h3 className="font-heading text-lg font-semibold">
            {termName(term)}
            {term.isCurrent && (
              <span className="ml-2 align-middle font-sans text-sm font-normal text-muted-foreground">
                in progress
              </span>
            )}
          </h3>
          <TermHoursBar
            term={term}
            isProbation={data.isProbation}
            hours={hours[index]}
            limit={limits[index]}
            saveLimit={saveLimits[index]}
          />

          <TermPanel
            key={selectedKey}
            rows={rowsFor(data, index, assignments)}
            name={termName(term)}
            canEdit={canEdit && !term.isCurrent}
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

import * as React from "react";
import { CircleAlert, X } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveDraftSchedule } from "../api";
import { useLeaveEditor } from "../hooks/useLeaveEditor";
import type {
  CourseEligibility,
  CreditHours,
  OfferingOption,
  ScheduleView,
  TemplateEntry,
} from "../types";
import {
  overlapMessage,
  type PreviewPart,
  partsClash,
  slotsOverlap,
} from "../utils";
import { CoursePicker } from "./CoursePicker";
import { CreditHoursSummary } from "./CreditHoursSummary";
import type { SlotPicks } from "./OfferingRow";
import { ScheduleFormHeader } from "./ScheduleFormHeader";
import { SchedulePreview } from "./SchedulePreview";

const NO_PICKS: SlotPicks = { lectureSlot: "", tutorialSlot: "", labSlot: "" };

interface DraftScheduleFormProps {
  options: OfferingOption[];
  studentId: string;
  /** The draft's current picks; empty for a student with no draft yet. */
  entries: TemplateEntry[];
  /** Where to go after saving, and where Cancel goes. */
  doneHref: string;
  /** Shown between the header and the course picker, e.g. the student's preferences. */
  context?: React.ReactNode;
  /** Codes of the student's mandatory courses: preselected and not removable. */
  mandatoryCodes?: string[];
  /** The student's hour limits; the summary is hidden while null. */
  creditHours?: CreditHours | null;
  /** Slots the saved draft already holds a seat in. */
  heldSlotIds?: string[];
  /** Which courses the student may take; null lists every course unfiltered. */
  eligibility?: CourseEligibility | null;
  /** The saved schedule's courses, to name drafted courses whose offering is no longer listed. */
  scheduledCourses?: ScheduleView["courses"];
  /**
   * Why the draft's courses can't change (a submitted or accepted graduation
   * plan fixes them); only slots can. Null when courses can change.
   */
  coursesFixedReason?: string | null;
}

/** Offering id -> picked slot ids; courses not in the draft are absent. */
function initialPicks(entries: TemplateEntry[]) {
  const picks: Record<string, SlotPicks> = {};
  for (const entry of entries) {
    picks[entry.offering] = {
      lectureSlot: entry.lectureSlot ?? "",
      tutorialSlot: entry.tutorialSlot ?? "",
      labSlot: entry.labSlot ?? "",
    };
  }
  return picks;
}

/** An advisor or coordinator builds an advising student's draft: courses, then each one's slots. */
export function DraftScheduleForm({
  options,
  studentId,
  entries,
  doneHref,
  context,
  mandatoryCodes = [],
  creditHours = null,
  heldSlotIds = [],
  eligibility = null,
  scheduledCourses = [],
  coursesFixedReason = null,
}: DraftScheduleFormProps) {
  // Offering id -> why the student can't take it at all: these block saving,
  // so such courses are hidden/greyed out (absent when they can).
  const ineligible = React.useMemo(
    () =>
      new Map(
        (eligibility?.offerings ?? [])
          .filter((o) => !o.canSave)
          .map((o) => [
            o.offering,
            o.reasons.filter((r) => r.blocksSave).map((r) => r.reason),
          ]),
      ),
    [eligibility],
  );
  const { token } = useAuth();
  // Back, Cancel and Save all return to the student's schedule tab.
  const leave = useLeaveEditor(doneHref);
  // Cancel asks first, since it throws away the unsaved picks.
  const [isConfirmingCancel, setIsConfirmingCancel] = React.useState(false);
  const [chosenPicks, setPicks] = React.useState(() => initialPicks(entries));
  const { isSaving, error, submit, reset } = useFormSubmit();

  const isMandatory = (option: OfferingOption) =>
    mandatoryCodes.includes(option.courseCode);
  // Mandatory courses are always in the draft, even before any slot is picked.
  const picks = { ...chosenPicks };
  for (const option of options) {
    if (isMandatory(option) && !picks[option.offering]) {
      picks[option.offering] = NO_PICKS;
    }
  }

  const chosen = options.filter((option) => picks[option.offering]);
  // Drafted courses whose offering is no longer listed (unpublished since it
  // was saved). The course list can't show them, so they're listed separately
  // to be removed; until then they block marking the schedule ready.
  const unavailable = Object.keys(picks)
    .filter((offering) => !options.some((o) => o.offering === offering))
    .map((offering) => {
      const courseId = entries.find((e) => e.offering === offering)?.course;
      const course = scheduledCourses.find((c) => c.course.id === courseId);
      return {
        offering,
        label: course
          ? `${course.course.code} ${course.course.name}`
          : "A course",
      };
    });
  // Ticked courses the student may not take: the server refuses to save them,
  // so each is listed with why (mandatory retakes are never here).
  const ineligibleChosen = chosen.flatMap((option) => {
    const reasons = ineligible.get(option.offering);
    return reasons ? [{ option, reasons }] : [];
  });
  // Catalogue hours are lecture + tutorial + lab, as on the server.
  const selectedHours = chosen.reduce(
    (sum, option) =>
      sum + option.lectureHours + option.tutorialHours + option.labHours,
    0,
  );
  const parts: PreviewPart[] = chosen.map((option) => {
    const { lectureSlot, tutorialSlot, labSlot } = picks[option.offering];
    return { option, slotIds: [lectureSlot, tutorialSlot, labSlot] };
  });
  const clash = partsClash(parts);
  // The last refused pick (or refused save); cleared by the next change.
  const [overlapError, setOverlapError] = React.useState<string | null>(null);
  // A clash already in the picks is only possible for a draft saved before
  // overlaps were blocked; it stays shown until one of the slots changes.
  // A failed save (e.g. another user just took the final seat) shows here too.
  const shownError =
    overlapError ??
    error ??
    (clash && `${clash} Change one of them before saving.`);
  const dismissError = () => {
    setOverlapError(null);
    reset();
  };
  // A drafted course needs every class it has: lecture, tutorial and lab.
  const missing = chosen.find((option) => {
    const { lectureSlot, tutorialSlot, labSlot } = picks[option.offering];
    const has = (type: string) => option.slots.some((s) => s.type === type);
    return (
      (has("LECTURE") && !lectureSlot) ||
      (has("TUTORIAL") && !tutorialSlot) ||
      (has("LAB") && !labSlot)
    );
  });
  // Not a save blocker: an incomplete draft can be saved and finished later.
  // The server only requires a complete draft when it is marked ready.
  const incomplete =
    chosen.length === 0
      ? "No courses picked yet."
      : missing &&
        `${missing.courseCode} still needs every class (lecture, tutorial, lab).`;
  const lectures = Object.fromEntries(
    Object.entries(picks).map(([offering, slots]) => [
      offering,
      [slots.lectureSlot],
    ]),
  );

  const toggle = (offering: string, isIncluded: boolean) => {
    if (coursesFixedReason) return;
    setOverlapError(null);
    setPicks((current) => {
      const next = { ...current };
      if (isIncluded) next[offering] = NO_PICKS;
      else delete next[offering];
      return next;
    });
  };

  /** The picked slot that `slotId` would overlap, ignoring the one it replaces. */
  const overlapWith = (
    offering: string,
    field: keyof SlotPicks,
    slotId: string,
  ) => {
    const option = options.find((o) => o.offering === offering);
    const slot = option?.slots.find((s) => s.id === slotId);
    if (!option || !slot) return null;
    for (const other of options) {
      const otherPicks = picks[other.offering];
      if (!otherPicks) continue;
      for (const otherField of Object.keys(otherPicks) as (keyof SlotPicks)[]) {
        if (other.offering === offering && otherField === field) continue;
        const otherSlot = other.slots.find(
          (s) => s.id === otherPicks[otherField],
        );
        if (otherSlot && slotsOverlap(slot, otherSlot)) {
          return overlapMessage(option, slot, {
            option: other,
            slot: otherSlot,
          });
        }
      }
    }
    return null;
  };

  const pick = (offering: string, field: keyof SlotPicks, slotId: string) => {
    // A student can't be in two classes at once: refuse the pick and say why.
    // The dropdown is controlled, so it stays on the previous choice.
    const overlap = slotId ? overlapWith(offering, field, slotId) : null;
    setOverlapError(overlap);
    if (overlap) return;
    setPicks((current) => ({
      ...current,
      [offering]: { ...NO_PICKS, ...current[offering], [field]: slotId },
    }));
  };

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    // Overlapping slots are never saved (the server rejects them too).
    if (clash) {
      setOverlapError(`The draft can't be saved. ${clash}`);
      return;
    }
    void submit(async () => {
      await saveDraftSchedule(
        token,
        studentId,
        Object.entries(picks).map(([offering, slots]) => ({
          offering,
          lectureSlot: slots.lectureSlot || null,
          tutorialSlot: slots.tutorialSlot || null,
          labSlot: slots.labSlot || null,
        })),
      );
      toast.success(
        incomplete
          ? "Draft saved. You can finish it later from Edit draft."
          : "Draft saved.",
      );
      leave();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <ScheduleFormHeader
        title="Student Draft Schedule"
        doneHref={doneHref}
        isSaveDisabled={isSaving}
        isSaving={isSaving}
        saveLabel="Save draft"
        onCancel={() => setIsConfirmingCancel(true)}
        onBack={leave}
        backLabel="Back to schedule"
      />

      <ConfirmDialog
        open={isConfirmingCancel}
        onOpenChange={setIsConfirmingCancel}
        title="Cancel editing?"
        description="Are you sure you want to cancel? Any changes to the draft since it was last saved will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setIsConfirmingCancel(false);
          leave();
        }}
      />

      {unavailable.length > 0 && (
        <section
          aria-label="Courses no longer offered"
          className="flex shrink-0 flex-col gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <p>
            {unavailable.length === 1 ? "This course's" : "These courses'"}{" "}
            offering was unpublished after the draft was saved. The draft can
            still be saved, but it can't be marked ready until{" "}
            {unavailable.length === 1 ? "it is" : "they are"} removed (or
            published again).
          </p>
          <ul className="flex flex-col gap-1.5">
            {unavailable.map(({ offering, label }) => (
              <li key={offering} className="flex items-center justify-between gap-3">
                <span className="font-medium">{label}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggle(offering, false)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ineligibleChosen.length > 0 && (
        <section
          aria-label="Courses the student can't take"
          className="flex shrink-0 flex-col gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <p>
            The student isn't eligible for{" "}
            {ineligibleChosen.length === 1 ? "this course" : "these courses"},
            so the draft can't be saved until{" "}
            {ineligibleChosen.length === 1 ? "it is" : "they are"} unticked.
          </p>
          <ul className="flex flex-col gap-1.5">
            {ineligibleChosen.map(({ option, reasons }) => (
              <li
                key={option.offering}
                className="flex items-center justify-between gap-3"
              >
                <span>
                  <span className="font-medium">
                    {option.courseCode} {option.courseName}
                  </span>
                  : {reasons.join("; ")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggle(option.offering, false)}
                >
                  Untick
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {incomplete && (
        <Alert variant="info" className="shrink-0">
          Unfinished: {incomplete} You can still save the draft and finish it
          later.
        </Alert>
      )}

      {coursesFixedReason && (
        <Alert variant="info" className="shrink-0">
          {coursesFixedReason}
        </Alert>
      )}

      {context}

      {creditHours && (
        <CreditHoursSummary selected={selectedHours} summary={creditHours} />
      )}

      <div className="grid gap-6 xl:h-[calc(100svh-7rem)] xl:min-h-[32rem] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
        <CoursePicker
          options={[...options].sort(
            (a, b) => Number(isMandatory(b)) - Number(isMandatory(a)),
          )}
          lectures={lectures}
          semester={0}
          onToggle={toggle}
          isLocked={isMandatory}
          isFixed={coursesFixedReason ? () => true : undefined}
          showTakenSlots
          isSearchAlwaysVisible
          isCompact
          showCapacity
          canFilterSelected
          isHeld={(slotId) => heldSlotIds.includes(slotId)}
          // Red outline while something blocks saving or would be rejected,
          // each explained in a red box: a refused pick, refused save or
          // overlap, an unpublished course, or a course the student can't take.
          hasError={
            Boolean(shownError) ||
            unavailable.length > 0 ||
            ineligibleChosen.length > 0
          }
          // Only courses the student may take, unless "Show ineligible courses" is on.
          isRecommended={
            eligibility
              ? (option) => !ineligible.has(option.offering)
              : undefined
          }
          getIneligibleReasons={(option) => ineligible.get(option.offering)}          filterLabels={{
            showAll: `Show ineligible courses (${ineligible.size})`,
            showFiltered: "Hide ineligible courses",
            empty: "None of this term's courses are open to this student.",
          }}
          onPick={(offering, _index, slotId) =>
            pick(offering, "lectureSlot", slotId)
          }
          getExtra={(offering) => ({
            tutorialSlot: picks[offering]?.tutorialSlot ?? "",
            labSlot: picks[offering]?.labSlot ?? "",
            onPick: (field, slotId) => pick(offering, field, slotId),
          })}
        />

        {/* Stacked: between the courses and the week. Side by side: above the week. */}
        <div className="flex min-h-0 flex-col gap-3">
          {shownError && (
            <div
              role="alert"
              className="flex shrink-0 items-start gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <p className="flex-1">{shownError}</p>
              {(overlapError || error) && (
                <button
                  type="button"
                  aria-label="Dismiss"
                  className="shrink-0 rounded-sm opacity-70 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={dismissError}
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
          <SchedulePreview
            untitled
            parts={parts}
            highlightOverlaps
            className="xl:flex-1"
            emptyText="Tick a course and pick its slots to see the week here."
          />
        </div>
      </div>
    </form>
  );
}

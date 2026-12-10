import * as React from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { autoFillDraft, saveDraftSchedule } from "../api";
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
import { creditLimit, CreditHoursSummary } from "./CreditHoursSummary";
import { type DraftNotice, DraftNotices } from "./DraftNotices";
import { IneligibleReasonText } from "./IneligibleReasonText";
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
  /** Shown in the title instead of "Student". */
  studentName?: string;
  /** Major and semester, shown under the title. */
  studentInfo?: string;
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
function initialPicks(
  entries: Pick<
    TemplateEntry,
    "offering" | "lectureSlot" | "tutorialSlot" | "labSlot"
  >[],
) {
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
  options: allOptions,
  studentId,
  entries,
  doneHref,
  context,
  studentName,
  studentInfo,
  mandatoryCodes = [],
  creditHours = null,
  heldSlotIds = [],
  eligibility = null,
  scheduledCourses = [],
  coursesFixedReason = null,
}: DraftScheduleFormProps) {
  // Courses not normally offered this term never appear.
  const options = React.useMemo(
    () => allOptions.filter((o) => o.isInSeason),
    [allOptions],
  );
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
  const [isPreferencesOpen, setIsPreferencesOpen] = React.useState(false);
  const [isConfirmingAuto, setIsConfirmingAuto] = React.useState(false);
  // Slots the auto-filled draft took a seat in, on top of the ones the page loaded with.
  const [autoHeldSlotIds, setAutoHeldSlotIds] = React.useState<string[]>([]);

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
        code: course?.course.code ?? null,
        name: course?.course.name ?? null,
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
  // With a bachelor project the limit is two core and two humanities courses, not hours.
  const courseCounts = {
    humanities: chosen.filter((option) => option.isHumanities).length,
    core: chosen.filter((option) => !option.isHumanities).length,
  };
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

  /** Replaces the saved draft with an automatic one (mandatory + semester courses, fewest gaps). */
  const autoFill = () => {
    if (!token) return;
    setIsConfirmingAuto(false);
    void submit(async () => {
      const result = await autoFillDraft(token, studentId);
      const dropped = result.dropped.length
        ? ` Left out: ${result.dropped.map((d) => d.courseCode).join(", ")}.`
        : "";
      const spare =
        result.hours.spare === null ? "" : ` ${result.hours.spare} h left for you to add.`;
      toast.success(
        `Draft created with ${result.courses.length} courses.${spare}${dropped} You can edit it below.`,
      );
      // Stay here: show the new draft in the editor, already saved.
      setPicks(initialPicks(result.entries));
      setAutoHeldSlotIds(
        result.entries.flatMap((e) =>
          [e.lectureSlot, e.tutorialSlot, e.labSlot].filter(
            (id): id is string => Boolean(id),
          ),
        ),
      );
      setOverlapError(null);
    });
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
      try {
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
      } catch (caught) {
        // A refused save also pops up, as in the graduation plan, so it isn't missed.
        if (caught instanceof Error) {
          toast.error(`Can't save the draft: ${caught.message}`);
        }
        throw caught;
      }
      toast.success(
        incomplete
          ? "Draft saved. You can finish it later from Edit draft."
          : "Draft saved.",
      );
      leave();
    });
  };

  const overLimit =
    creditHours && !creditHours.bachelorProject
      ? selectedHours - (creditLimit(creditHours) ?? Infinity)
      : 0;
  const notices: DraftNotice[] = [
    ...unavailable.map(({ offering, code, name }) => ({
      id: `unavailable-${offering}`,
      tone: "error" as const,
      text: (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {code ? (
            <>
              <StatusPill className="px-2 py-0.5 tabular-nums">
                {code}
              </StatusPill>
              {name && <b>{name}</b>}
            </>
          ) : (
            <b>A course</b>
          )}
          <span>
            is no longer offered. Remove it before marking the draft ready.
          </span>
        </span>
      ),
      action: { label: "Remove", onClick: () => toggle(offering, false) },
    })),
    ...ineligibleChosen.map(({ option, reasons }) => ({
      id: `ineligible-${option.offering}`,
      tone: "error" as const,
      text: (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <StatusPill className="px-2 py-0.5 tabular-nums">
            {option.courseCode}
          </StatusPill>
          <span>
            <b>{option.courseName}</b>: the student can&apos;t take it (
          </span>
          {reasons.map((reason, index) => (
            <React.Fragment key={reason}>
              {index > 0 && <span>; </span>}
              <IneligibleReasonText reason={reason} />
            </React.Fragment>
          ))}
          <span>).</span>
        </span>
      ),
      action: {
        label: "Untick",
        onClick: () => toggle(option.offering, false),
      },
    })),
    ...(shownError
      ? [
          {
            id: "error",
            tone: "error" as const,
            text: shownError,
            onDismiss: overlapError || error ? dismissError : undefined,
          },
        ]
      : []),
    ...(overLimit > 0
      ? [
          {
            id: "over-limit",
            tone: "error" as const,
            text:
              creditHours?.probation
                ? `${overLimit} h over the limit. This student is on probation and can't request extra hours: remove courses before marking ready.`
                : `${overLimit} h over the limit. Remove a course or request extra hours before marking ready.`,
          },
        ]
      : []),
    ...(coursesFixedReason
      ? [{ id: "fixed", tone: "info" as const, text: coursesFixedReason }]
      : []),
  ];

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <ScheduleFormHeader
        title={studentName ? `${studentName}'s Draft Schedule` : "Student Draft Schedule"}
        description={studentInfo}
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

      <ConfirmDialog
        open={isConfirmingAuto}
        onOpenChange={setIsConfirmingAuto}
        title="Auto-fill the draft?"
        description="This saves a new draft with the mandatory courses and this semester's courses, placed with the fewest gaps and some hours left free for you to add courses. It replaces the draft as saved, and unsaved changes here are lost."
        confirmLabel="Auto-fill"
        confirmVariant="default"
        onConfirm={autoFill}
      />

      {/* One card for everything about the draft: hours, preferences and what needs fixing. */}
      <section
        aria-label="Draft overview"
        className="shrink-0 overflow-hidden rounded-xl border border-border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
          {creditHours ? (
            <CreditHoursSummary
                selected={selectedHours}
                summary={creditHours}
                courseCounts={courseCounts}
              />
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-1">
            {!coursesFixedReason && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={() => setIsConfirmingAuto(true)}
              >
                <Sparkles aria-hidden />
                Auto-fill draft
              </Button>
            )}
            {context && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={isPreferencesOpen}
                onClick={() => setIsPreferencesOpen((open) => !open)}
              >
                Student preferences
                <ChevronDown
                  aria-hidden
                  className={`transition-transform ${isPreferencesOpen ? "rotate-180" : ""}`}
                />
              </Button>
            )}
          </div>
        </div>
        <DraftNotices notices={notices} />
        {context && isPreferencesOpen && (
          <div className="border-t border-border p-4">{context}</div>
        )}
      </section>

      <div className="grid gap-6 xl:h-[calc(100svh-7rem)] xl:min-h-128 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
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
          isHeld={(slotId) =>
            heldSlotIds.includes(slotId) || autoHeldSlotIds.includes(slotId)
          }
          // Red outline while something blocks saving or would be rejected,
          // each explained in a red box: a refused pick, refused save or
          // overlap, an unpublished course, or a course the student can't take.
          hasError={
            Boolean(shownError) ||
            unavailable.length > 0 ||
            ineligibleChosen.length > 0
          }
          // Only courses the student may take, unless "Show all courses" is on (then ineligible ones are greyed out with their reasons).
          isRecommended={
            eligibility
              ? (option) => !ineligible.has(option.offering)
              : undefined
          }
          getIneligibleReasons={(option) => ineligible.get(option.offering)}          filterLabels={{
            showAll: "Show all courses",
            showFiltered: "Show eligible courses only",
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

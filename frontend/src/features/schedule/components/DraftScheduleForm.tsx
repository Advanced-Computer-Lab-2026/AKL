import * as React from "react";
import { CircleAlert, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveDraftSchedule } from "../api";
import type { CreditHours, OfferingOption, TemplateEntry } from "../types";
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
}: DraftScheduleFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Opened from the schedule tab (not a direct link): leaving goes back in
  // history instead of pushing the schedule page again. Pushing would leave
  // this editor behind it, so the student page's "Back to students" (which
  // goes back one step) would reopen the editor instead of the list.
  const [cameFromApp] = React.useState(() => location.key !== "default");
  const leave = () => {
    if (cameFromApp) void navigate(-1);
    else void navigate(doneHref, { replace: true });
  };
  const [chosenPicks, setPicks] = React.useState(() => initialPicks(entries));
  const { isSaving, error, submit } = useFormSubmit();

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
  const shownError =
    overlapError ?? (clash && `${clash} Change one of them before saving.`);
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
        description="Tick the student's courses, then choose a lecture, tutorial and lab for each. You can save an unfinished draft and continue later; every course needs all of them before the draft can be released to the student."
        doneHref={doneHref}
        isSaveDisabled={isSaving}
        isSaving={isSaving}
        saveLabel="Save draft"
        onCancel={leave}
      />

      {incomplete && (
        <Alert variant="info" className="shrink-0">
          Unfinished: {incomplete} You can still save the draft and finish it
          later.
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
          showTakenSlots
          isSearchAlwaysVisible
          isCompact
          showCapacity
          canFilterSelected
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
              {overlapError && (
                <button
                  type="button"
                  aria-label="Dismiss"
                  className="shrink-0 rounded-sm opacity-70 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => setOverlapError(null)}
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

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {error && <Alert>{error}</Alert>}
      </div>
    </form>
  );
}

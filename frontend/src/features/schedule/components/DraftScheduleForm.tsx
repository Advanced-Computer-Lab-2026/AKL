import * as React from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveDraftSchedule } from "../api";
import type { OfferingOption, TemplateEntry } from "../types";
import { type PreviewPart, partsClash } from "../utils";
import { CoursePicker } from "./CoursePicker";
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
}: DraftScheduleFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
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
  const parts: PreviewPart[] = chosen.map((option) => {
    const { lectureSlot, tutorialSlot, labSlot } = picks[option.offering];
    return { option, slotIds: [lectureSlot, tutorialSlot, labSlot] };
  });
  const clash = partsClash(parts);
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
  const incomplete =
    chosen.length === 0
      ? "Pick at least one course for the draft."
      : missing &&
        `Pick every class (lecture, tutorial, lab) for ${missing.courseCode}.`;
  const lectures = Object.fromEntries(
    Object.entries(picks).map(([offering, slots]) => [
      offering,
      [slots.lectureSlot],
    ]),
  );

  const toggle = (offering: string, isIncluded: boolean) =>
    setPicks((current) => {
      const next = { ...current };
      if (isIncluded) next[offering] = NO_PICKS;
      else delete next[offering];
      return next;
    });

  const pick = (offering: string, field: keyof SlotPicks, slotId: string) =>
    setPicks((current) => ({
      ...current,
      [offering]: { ...NO_PICKS, ...current[offering], [field]: slotId },
    }));

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    const problem = incomplete ?? clash;
    if (problem) {
      toast.error(problem);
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
      void navigate(doneHref);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <ScheduleFormHeader
        title="Student Draft Schedule"
        description="Tick the student's courses, then choose a lecture, tutorial and lab for each. Every course needs all of them before the draft can be released to the student."
        doneHref={doneHref}
        isSaveDisabled={isSaving}
        isSaving={isSaving}
      />

      {context}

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
          onPick={(offering, _index, slotId) =>
            pick(offering, "lectureSlot", slotId)
          }
          getExtra={(offering) => ({
            tutorialSlot: picks[offering]?.tutorialSlot ?? "",
            labSlot: picks[offering]?.labSlot ?? "",
            onPick: (field, slotId) => pick(offering, field, slotId),
          })}
        />

        <SchedulePreview
          untitled
          parts={parts}
          emptyText="Tick a course and pick its slots to see the week here."
        />
      </div>

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {error && <Alert>{error}</Alert>}
      </div>
    </form>
  );
}

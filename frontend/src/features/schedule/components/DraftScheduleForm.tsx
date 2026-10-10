import * as React from "react";
import { useNavigate } from "react-router";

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
}: DraftScheduleFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [picks, setPicks] = React.useState(() => initialPicks(entries));
  const { isSaving, error, submit } = useFormSubmit();

  const chosen = options.filter((option) => picks[option.offering]);
  const parts: PreviewPart[] = chosen.map((option) => {
    const { lectureSlot, tutorialSlot, labSlot } = picks[option.offering];
    return { option, slotIds: [lectureSlot, tutorialSlot, labSlot] };
  });
  const clash = partsClash(parts);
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
      [offering]: { ...current[offering], [field]: slotId },
    }));

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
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
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 xl:min-h-0 xl:flex-1"
    >
      <ScheduleFormHeader
        title="Student Draft Schedule"
        description="Tick the student's courses, then choose a lecture, tutorial and lab for each. Every course needs all of them before the draft can be released to the student."
        doneHref={doneHref}
        isSaveDisabled={isSaving || clash !== null}
        isSaving={isSaving}
      />

      {context}

      <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
        <CoursePicker
          options={options}
          lectures={lectures}
          semester={0}
          onToggle={toggle}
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
        {(clash ?? error) && <Alert>{clash ?? error}</Alert>}
      </div>
    </form>
  );
}

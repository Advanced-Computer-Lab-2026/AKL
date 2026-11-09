import * as React from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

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
/** Mirrors MAX_TERM_CREDIT_HOURS in backend/src/utils/creditHours.js; the server is the authority. */
const BASE_CREDIT_LIMIT = 30;

const hoursOf = (option: OfferingOption) =>
  option.lectureHours + option.tutorialHours + option.labHours;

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
  /** Hours a coordinator already approved above the 30-hour cap. */
  approvedExtraHours?: number;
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
  approvedExtraHours = 0,
}: DraftScheduleFormProps) {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const isCoordinator = user?.role === "COORDINATOR";
  const [extraHours, setExtraHours] = React.useState(approvedExtraHours);
  const [chosenPicks, setPicks] = React.useState(() => initialPicks(entries));
  const { isSaving, submit } = useFormSubmit();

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
  const totalHours = chosen.reduce((sum, option) => sum + hoursOf(option), 0);
  const creditLimit = BASE_CREDIT_LIMIT + extraHours;
  const lectures = Object.fromEntries(
    Object.entries(picks).map(([offering, slots]) => [
      offering,
      [slots.lectureSlot],
    ]),
  );

  const toggle = (offering: string, isIncluded: boolean) => {
    const added = options.find((option) => option.offering === offering);
    if (isIncluded && added && totalHours + hoursOf(added) > creditLimit) {
      toast.warning(
        `Adding ${added.courseCode} brings the draft to ${totalHours + hoursOf(added)} credit hours, over the ${creditLimit}-hour limit. A coordinator must approve extra hours.`,
      );
    }
    setPicks((current) => {
      const next = { ...current };
      if (isIncluded) next[offering] = NO_PICKS;
      else delete next[offering];
      return next;
    });
  };

  const pick = (offering: string, field: keyof SlotPicks, slotId: string) =>
    setPicks((current) => ({
      ...current,
      [offering]: { ...NO_PICKS, ...current[offering], [field]: slotId },
    }));

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    // A draft may be partial; completeness is checked when it is marked ready.
    if (clash) {
      toast.error(clash);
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
          isCoordinator ? extraHours : undefined,
        );
      } catch (caught) {
        toast.error(
          caught instanceof Error
            ? caught.message
            : "Could not save the draft.",
        );
        return;
      }
      toast.success("Draft saved.");
      void navigate(doneHref);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <ScheduleFormHeader
        title="Student Draft Schedule"
        description="Tick the student's courses, then choose a lecture, tutorial and lab for each. You can save a partial draft; every course needs all of them before it can be released to the student."
        doneHref={doneHref}
        isSaveDisabled={isSaving}
        isSaving={isSaving}
      />

      <div className="flex shrink-0 flex-col gap-2 rounded-xl border border-border bg-card px-4 py-2">
        {context}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${context ? "border-t border-border pt-2" : ""}`}
        >
          <p
            className={
              totalHours > creditLimit
                ? "text-sm font-semibold text-destructive"
                : "text-sm font-semibold"
            }
          >
            Credit hours: {totalHours} / {creditLimit}
            {extraHours > 0 && ` (${extraHours} extra approved)`}
          </p>
          {isCoordinator && (
            <label className="flex items-center gap-3 text-sm font-semibold">
              Approved extra hours
              <input
                id="approved-extra-hours"
                type="number"
                min={0}
                max={30}
                value={extraHours}
                onChange={(event) =>
                  setExtraHours(
                    Math.max(0, Math.trunc(Number(event.target.value))),
                  )
                }
                className="h-8 w-24 rounded-lg border border-input bg-card px-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
              />
            </label>
          )}
        </div>
      </div>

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
    </form>
  );
}

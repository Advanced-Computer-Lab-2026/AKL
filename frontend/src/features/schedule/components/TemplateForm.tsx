import * as React from "react";
import { Link, useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveTemplate } from "../api";
import type {
  GroupSchedule,
  OfferingOption,
  ScheduleTemplate,
  SlotOption,
} from "../types";
import { groupLabel, type PreviewPart, partsClash, slotCount } from "../utils";
import { OfferingRow, type SlotPicks } from "./OfferingRow";
import { ScheduleFormHeader } from "./ScheduleFormHeader";
import { SchedulePreview } from "./SchedulePreview";

const PICK_FIELDS = [
  "tutorialSlot" as const,
  "tutorialSlot2" as const,
  "labSlot" as const,
  "labSlot2" as const,
];
const NO_PICKS: SlotPicks = { lectureSlot: "", tutorialSlot: "", labSlot: "" };

interface TemplateFormProps {
  options: OfferingOption[];
  /** Groups the template can belong to. */
  groups: GroupSchedule[];
  /** Existing templates, used to suggest the next tutorial number for a new one. */
  existing?: ScheduleTemplate[];
  /** The template being edited; omit to create a new one. */
  template?: ScheduleTemplate;
  /** Where to go after a successful save. */
  doneHref: string;
  title: string;
  description: string;
}

/** The tutorial number after the highest one of the group; "1" for a group with none yet. */
function nextIdentifier(existing: ScheduleTemplate[], groupId: string) {
  const numbers = existing
    .filter((t) => t.groupSchedule === groupId)
    .map((t) => Number(t.templateIdentifier));
  return String(Math.max(0, ...numbers.filter(Number.isFinite)) + 1);
}

function initialPicks(template?: ScheduleTemplate) {
  const picks: Record<string, SlotPicks> = {};
  for (const entry of template?.entries ?? []) {
    picks[entry.offering] = {
      ...NO_PICKS,
      tutorialSlot: entry.tutorialSlot ?? "",
      tutorialSlot2: entry.tutorialSlot2 ?? "",
      labSlot: entry.labSlot ?? "",
      labSlot2: entry.labSlot2 ?? "",
    };
  }
  return picks;
}

export function TemplateForm({
  options,
  groups,
  existing = [],
  template,
  doneHref,
  title,
  description,
}: TemplateFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [groupId, setGroupId] = React.useState(template?.groupSchedule ?? "");
  const [identifier, setIdentifier] = React.useState(
    template?.templateIdentifier ?? "",
  );
  const [isIdentifierEdited, setIsIdentifierEdited] = React.useState(false);
  const [isPublished, setIsPublished] = React.useState(
    template?.publicationStatus === "PUBLISHED",
  );
  const [picks, setPicks] = React.useState(() => initialPicks(template));
  const [hasTriedSaving, setHasTriedSaving] = React.useState(false);
  const { isSaving, error, submit } = useFormSubmit();

  // The courses and lectures always come from the chosen group schedule; picks carry over by course.
  const entries = groups.find((g) => g._id === groupId)?.entries ?? [];
  const optionByOffering = new Map(options.map((o) => [o.offering, o]));
  const parts: PreviewPart[] = entries.flatMap((entry) => {
    const option = optionByOffering.get(entry.offering);
    const chosen = picks[entry.offering];
    return option
      ? [
          {
            option,
            slotIds: [
              entry.lectureSlot,
              entry.lectureSlot2,
              chosen?.tutorialSlot,
              chosen?.tutorialSlot2,
              chosen?.labSlot,
              chosen?.labSlot2,
            ],
          },
        ]
      : [];
  });
  const clash = partsClash(parts);

  // Every slot chosen so far, so a dropdown can hide what another choice already uses.
  const chosenSlots = parts.flatMap(({ option, slotIds }) =>
    option.slots
      .filter((slot) => slotIds.includes(slot.id))
      .map((slot) => ({ slot })),
  );

  // Every tutorial and lab dropdown the course's hours call for must be filled.
  const unfilled = entries
    .map((entry) => optionByOffering.get(entry.offering))
    .find(
      (option) =>
        option &&
        (
          [
            ["TUTORIAL", "tutorialSlot", "tutorialSlot2"],
            ["LAB", "labSlot", "labSlot2"],
          ] as const
        ).some(([type, first, second]) => {
          const chosen = picks[option.offering];
          const needed = slotCount(option, type);
          return (
            (needed > 0 && !chosen?.[first]) ||
            (needed > 1 && !chosen?.[second])
          );
        }),
    );
  const incomplete =
    unfilled &&
    `Choose every tutorial and lab slot for ${unfilled.courseCode}.`;

  const pick = (offering: string, field: keyof SlotPicks, slotId: string) =>
    setPicks((current) => ({
      ...current,
      [offering]: { ...(current[offering] ?? NO_PICKS), [field]: slotId },
    }));

  const shownIncomplete = hasTriedSaving ? incomplete : undefined;

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasTriedSaving(true);
    if (!token || incomplete) return;
    void submit(async () => {
      await saveTemplate(token, template?._id, {
        ...(groupId === template?.groupSchedule
          ? {}
          : { groupSchedule: groupId }),
        templateIdentifier: identifier,
        publicationStatus: isPublished ? "PUBLISHED" : "UNPUBLISHED",
        entries: entries.map(({ offering }) => ({
          offering,
          tutorialSlot: picks[offering]?.tutorialSlot || null,
          tutorialSlot2: picks[offering]?.tutorialSlot2 || null,
          labSlot: picks[offering]?.labSlot || null,
          labSlot2: picks[offering]?.labSlot2 || null,
        })),
      });
      void navigate(doneHref);
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 xl:min-h-0 xl:flex-1"
    >
      <ScheduleFormHeader
        title={title}
        description={description}
        doneHref={doneHref}
        isSaveDisabled={isSaving || clash !== null}
        isSaving={isSaving}
      />

      <SectionCard className="shrink-0 py-3 sm:py-3">
        <div className="grid items-end gap-3 md:grid-cols-3">
          <SelectField
            id="template-group"
            label="Group schedule"
            className="h-9"
            required
            value={groupId}
            onChange={(event) => {
              setGroupId(event.target.value);
              if (!template && !isIdentifierEdited) {
                setIdentifier(nextIdentifier(existing, event.target.value));
              }
            }}
          >
            <option value="">Choose a group…</option>
            {groups.map((group) => (
              <option key={group._id} value={group._id}>
                {groupLabel(group)}
              </option>
            ))}
          </SelectField>
          <TextField
            id="template-identifier"
            label="Tutorial number"
            type="number"
            min={1}
            className="h-9"
            required
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value);
              setIsIdentifierEdited(true);
            }}
          />
          <label className="flex h-9 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={isPublished}
              onChange={(event) => setIsPublished(event.target.checked)}
            />
            Published (students can be assigned)
          </label>
        </div>
      </SectionCard>

      <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
        <SectionCard className="pt-3 sm:pt-3 xl:min-h-0">
          {entries.length === 0 ? (
            <Alert variant="info">
              {groups.length === 0 ? (
                <>
                  There are no group schedules yet.{" "}
                  <Link
                    to="/coordinator/group-schedules/new"
                    className="font-semibold underline"
                  >
                    Create one first
                  </Link>
                  .
                </>
              ) : (
                "Choose a group schedule to see its courses."
              )}
            </Alert>
          ) : (
            <div className="xl:relative xl:min-h-72 xl:flex-1">
              <ul className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1 xl:absolute xl:inset-0">
                {entries.map((entry) => {
                  const option = optionByOffering.get(entry.offering);
                  if (!option) return null;
                  const lectures: SlotOption[] = option.slots.filter(
                    (s) =>
                      s.id === entry.lectureSlot || s.id === entry.lectureSlot2,
                  );
                  return (
                    <OfferingRow
                      key={entry.offering}
                      option={option}
                      picks={picks[entry.offering] ?? NO_PICKS}
                      fields={PICK_FIELDS}
                      lectures={lectures}
                      takenBy={(field) =>
                        chosenSlots
                          .filter(
                            ({ slot }) =>
                              slot.id !== picks[entry.offering]?.[field],
                          )
                          .map(({ slot }) => slot)
                      }
                      onPick={(field, slotId) =>
                        pick(entry.offering, field, slotId)
                      }
                    />
                  );
                })}
              </ul>
            </div>
          )}
        </SectionCard>

        <SchedulePreview
          untitled
          highlightOverlaps
          parts={parts}
          emptyText="Choose a group schedule to see its lectures here, then add tutorials and labs."
        />
      </div>

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {(clash ?? shownIncomplete ?? error) && (
          <Alert>{clash ?? shownIncomplete ?? error}</Alert>
        )}
      </div>
    </form>
  );
}

import * as React from "react";
import { Link, useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { saveTemplate } from "../api";
import type {
  GroupSchedule,
  OfferingOption,
  ScheduleTemplate,
  SlotOption,
} from "../types";
import { findSlotClash, groupLabel, type PreviewPart } from "../utils";
import { OfferingRow, type SlotPicks } from "./OfferingRow";
import { SchedulePreview } from "./SchedulePreview";

const PICK_FIELDS = ["tutorialSlot" as const, "labSlot" as const];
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

/** "T2" -> "T3", keeping any zero padding ("T01" -> "T02"); "T1" for a group with none yet. */
function nextIdentifier(existing: ScheduleTemplate[], groupId: string) {
  let next = { prefix: "T", number: 0, width: 1 };
  for (const { groupSchedule, templateIdentifier } of existing) {
    const match = /^(\D*)(\d+)$/.exec(templateIdentifier.trim());
    if (groupSchedule === groupId && match && Number(match[2]) >= next.number) {
      next = {
        prefix: match[1],
        number: Number(match[2]),
        width: match[2].length,
      };
    }
  }
  return `${next.prefix}${String(next.number + 1).padStart(next.width, "0")}`;
}

function initialPicks(template?: ScheduleTemplate) {
  const picks: Record<string, SlotPicks> = {};
  for (const entry of template?.entries ?? []) {
    picks[entry.offering] = {
      ...NO_PICKS,
      tutorialSlot: entry.tutorialSlot ?? "",
      labSlot: entry.labSlot ?? "",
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
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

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
            slotIds: [entry.lectureSlot, chosen?.tutorialSlot, chosen?.labSlot],
          },
        ]
      : [];
  });
  const clash = findSlotClash(
    parts.flatMap(({ option, slotIds }) =>
      option.slots.filter((slot) => slotIds.includes(slot.id)),
    ),
  );

  const pick = (offering: string, field: keyof SlotPicks, slotId: string) =>
    setPicks((current) => ({
      ...current,
      [offering]: { ...(current[offering] ?? NO_PICKS), [field]: slotId },
    }));

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setIsSaving(true);
    try {
      await saveTemplate(token, template?._id, {
        ...(groupId === template?.groupSchedule
          ? {}
          : { groupSchedule: groupId }),
        templateIdentifier: identifier,
        publicationStatus: isPublished ? "PUBLISHED" : "UNPUBLISHED",
        entries: entries.map(({ offering }) => ({
          offering,
          tutorialSlot: picks[offering]?.tutorialSlot || null,
          labSlot: picks[offering]?.labSlot || null,
        })),
      });
      void navigate(doneHref);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 xl:min-h-0 xl:flex-1"
    >
      <PageHeader
        title={title}
        description={description}
        action={
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void navigate(doneHref)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={isSaving || clash !== null}
            >
              {isSaving ? "Saving…" : "Save"}
            </Button>
          </div>
        }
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
            className="h-9"
            required
            maxLength={30}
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
                  const lecture: SlotOption | undefined = option.slots.find(
                    (s) => s.id === entry.lectureSlot,
                  );
                  return (
                    <OfferingRow
                      key={entry.offering}
                      option={option}
                      picks={picks[entry.offering] ?? NO_PICKS}
                      fields={PICK_FIELDS}
                      lecture={lecture}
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
          parts={parts}
          emptyText="Choose a group schedule to see its lectures here, then add tutorials and labs."
        />
      </div>

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {(clash ?? error) && <Alert>{clash ?? error}</Alert>}
      </div>
    </form>
  );
}

import * as React from "react";
import { Link, useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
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
  /** Groups a new template can be created for. */
  groups: GroupSchedule[];
  /** The template being edited; omit to create a new one. Its group cannot change. */
  template?: ScheduleTemplate;
  /** Where to go after a successful save. */
  doneHref: string;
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
  template,
  doneHref,
}: TemplateFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [groupId, setGroupId] = React.useState(template?.groupSchedule ?? "");
  const [identifier, setIdentifier] = React.useState(
    template?.templateIdentifier ?? "",
  );
  const [isPublished, setIsPublished] = React.useState(
    template?.publicationStatus === "PUBLISHED",
  );
  const [picks, setPicks] = React.useState(() => initialPicks(template));
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  // The courses and lectures always come from the group schedule.
  const entries =
    template?.entries ?? groups.find((g) => g._id === groupId)?.entries ?? [];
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
        ...(template ? {} : { groupSchedule: groupId }),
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <SectionCard title="Template">
        <div className="grid gap-4 md:grid-cols-2">
          {template ? (
            <p className="text-sm">
              <span className="font-semibold">Group schedule: </span>
              {template.group ? groupLabel(template.group) : "Unknown"}
            </p>
          ) : (
            <SelectField
              id="template-group"
              label="Group schedule"
              required
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              <option value="">Choose a group…</option>
              {groups.map((group) => (
                <option key={group._id} value={group._id}>
                  {groupLabel(group)}
                </option>
              ))}
            </SelectField>
          )}
          <TextField
            id="template-identifier"
            label="Template identifier (e.g. T01)"
            required
            maxLength={30}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={isPublished}
            onChange={(event) => setIsPublished(event.target.checked)}
          />
          Published (students can be assigned to it)
        </label>
      </SectionCard>

      <SchedulePreview
        parts={parts}
        emptyText="Choose a group schedule to see its lectures here, then add tutorials and labs."
      />

      <SectionCard title="Tutorials and labs">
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
          <ul className="flex flex-col gap-3">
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
                  onPick={(field, slotId) => pick(entry.offering, field, slotId)}
                />
              );
            })}
          </ul>
        )}
      </SectionCard>

      <div aria-live="polite">
        {(clash ?? error) && <Alert>{clash ?? error}</Alert>}
      </div>
      <div>
        <Button type="submit" size="lg" disabled={isSaving || clash !== null}>
          {isSaving ? "Saving…" : "Save template"}
        </Button>
      </div>
    </form>
  );
}

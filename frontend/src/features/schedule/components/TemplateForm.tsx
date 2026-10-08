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
  /** The template being edited; omit to create a new one. */
  template?: ScheduleTemplate;
  /** Where to go after a successful save. */
  doneHref: string;
  title: string;
  description: string;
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
  title,
  description,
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
        ...(groupId === template?.groupSchedule ? {} : { groupSchedule: groupId }),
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
            onChange={(event) => setGroupId(event.target.value)}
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
            label="Template identifier (e.g. T01)"
            className="h-9"
            required
            maxLength={30}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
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
        <SectionCard title="Tutorials and labs" className="xl:min-h-0">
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
              <ul className="flex max-h-96 min-h-0 flex-col gap-3 overflow-y-auto pr-1 xl:absolute xl:inset-0 xl:max-h-none">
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

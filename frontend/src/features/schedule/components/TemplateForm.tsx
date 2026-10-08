import * as React from "react";
import { useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { saveTemplate } from "../api";
import type { OfferingOption, ScheduleTemplate } from "../types";
import { OfferingRow, type SlotPicks } from "./OfferingRow";

const MAJORS = ["CS", "DMET"] as const;
const NO_PICKS: SlotPicks = { lectureSlot: "", tutorialSlot: "", labSlot: "" };

interface TemplateFormProps {
  options: OfferingOption[];
  /** The template being edited; omit to create a new one. */
  template?: ScheduleTemplate;
  /** Where to go after a successful save. */
  doneHref: string;
}

function initialPicks(template?: ScheduleTemplate) {
  const picks: Record<string, SlotPicks> = {};
  for (const entry of template?.entries ?? []) {
    picks[entry.offering] = {
      lectureSlot: entry.lectureSlot ?? "",
      tutorialSlot: entry.tutorialSlot ?? "",
      labSlot: entry.labSlot ?? "",
    };
  }
  return picks;
}

export function TemplateForm({
  options,
  template,
  doneHref,
}: TemplateFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [major, setMajor] = React.useState(template?.major ?? MAJORS[0]);
  const [semester, setSemester] = React.useState(
    String(template?.semester ?? ""),
  );
  const [groupNumber, setGroupNumber] = React.useState(
    String(template?.groupNumber ?? ""),
  );
  const [isPublished, setIsPublished] = React.useState(
    template?.publicationStatus === "PUBLISHED",
  );
  const [picks, setPicks] = React.useState(() => initialPicks(template));
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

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

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setIsSaving(true);
    try {
      await saveTemplate(token, template?._id, {
        major,
        semester: Number(semester),
        groupNumber: Number(groupNumber),
        publicationStatus: isPublished ? "PUBLISHED" : "UNPUBLISHED",
        entries: Object.entries(picks).map(([offering, slots]) => ({
          offering,
          lectureSlot: slots.lectureSlot || null,
          tutorialSlot: slots.tutorialSlot || null,
          labSlot: slots.labSlot || null,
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
      <SectionCard title="Group">
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            id="template-major"
            label="Major"
            value={major}
            onChange={(event) => setMajor(event.target.value)}
          >
            {MAJORS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectField>
          <TextField
            id="template-semester"
            label="Semester"
            type="number"
            min={1}
            max={10}
            required
            value={semester}
            onChange={(event) => setSemester(event.target.value)}
          />
          <TextField
            id="template-group"
            label="Study group"
            type="number"
            min={1}
            required
            value={groupNumber}
            onChange={(event) => setGroupNumber(event.target.value)}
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

      <SectionCard title="Courses">
        {options.length === 0 ? (
          <Alert variant="info">
            No course offerings exist for the current term yet.
          </Alert>
        ) : (
          <ul className="flex flex-col gap-3">
            {options.map((option) => (
              <OfferingRow
                key={option.offering}
                option={option}
                picks={picks[option.offering]}
                onToggle={(isIncluded) => toggle(option.offering, isIncluded)}
                onPick={(field, slotId) => pick(option.offering, field, slotId)}
              />
            ))}
          </ul>
        )}
      </SectionCard>

      <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
      <div>
        <Button type="submit" size="lg" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save template"}
        </Button>
      </div>
    </form>
  );
}

import * as React from "react";
import { useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveGroup } from "../api";
import type { GroupSchedule, OfferingOption } from "../types";
import { type PreviewPart, partsClash } from "../utils";
import { CoursePicker } from "./CoursePicker";
import { ScheduleFormHeader } from "./ScheduleFormHeader";
import { SchedulePreview } from "./SchedulePreview";

const MAJORS = ["CS", "DMET"] as const;

interface GroupFormProps {
  options: OfferingOption[];
  /** The group being edited; omit to create a new one. */
  group?: GroupSchedule;
  /** Where to go after a successful save. */
  doneHref: string;
  title: string;
  description: string;
}

/** Offering id -> chosen lecture slot id ("" for none); courses not in the group are absent. */
function initialLectures(group?: GroupSchedule) {
  const lectures: Record<string, string> = {};
  for (const entry of group?.entries ?? []) {
    lectures[entry.offering] = entry.lectureSlot ?? "";
  }
  return lectures;
}

export function GroupForm({
  options,
  group,
  doneHref,
  title,
  description,
}: GroupFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [major, setMajor] = React.useState(group?.major ?? MAJORS[0]);
  const [semester, setSemester] = React.useState(String(group?.semester ?? ""));
  const [groupNumber, setGroupNumber] = React.useState(
    String(group?.groupNumber ?? ""),
  );
  const [lectures, setLectures] = React.useState(() => initialLectures(group));
  const { isSaving, error, submit } = useFormSubmit();

  const parts: PreviewPart[] = options
    .filter((option) => lectures[option.offering] !== undefined)
    .map((option) => ({ option, slotIds: [lectures[option.offering]] }));
  const clash = partsClash(parts);

  const toggle = (offering: string, isIncluded: boolean) =>
    setLectures((current) => {
      const next = { ...current };
      if (isIncluded) next[offering] = "";
      else delete next[offering];
      return next;
    });

  const pick = (offering: string, slotId: string) =>
    setLectures((current) => ({ ...current, [offering]: slotId }));

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      await saveGroup(token, group?._id, {
        major,
        semester: Number(semester),
        groupNumber: Number(groupNumber),
        entries: Object.entries(lectures).map(([offering, lectureSlot]) => ({
          offering,
          lectureSlot: lectureSlot || null,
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
        <div className="grid gap-3 md:grid-cols-3">
          <SelectField
            id="group-major"
            label="Major"
            className="h-9"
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
            id="group-semester"
            label="Semester"
            type="number"
            className="h-9"
            min={1}
            max={10}
            required
            value={semester}
            onChange={(event) => setSemester(event.target.value)}
          />
          <TextField
            id="group-number"
            label="Study group"
            className="h-9"
            type="number"
            min={1}
            required
            value={groupNumber}
            onChange={(event) => setGroupNumber(event.target.value)}
          />
        </div>
      </SectionCard>

      <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
        <CoursePicker
          options={options}
          lectures={lectures}
          semester={Number(semester)}
          onToggle={toggle}
          onPick={pick}
        />

        <SchedulePreview
          untitled
          parts={parts}
          emptyText="Tick a course and pick its lecture to see it here."
        />
      </div>

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {(clash ?? error) && <Alert>{clash ?? error}</Alert>}
      </div>
    </form>
  );
}

import * as React from "react";
import { toast } from "sonner";
import { useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { saveGroup } from "../api";
import type { GroupSchedule, OfferingOption } from "../types";
import {
  isRecommended,
  type PreviewPart,
  partsClash,
  slotCount,
} from "../utils";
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

/** Offering id -> chosen lecture slot ids ("" for none), one per lecture dropdown; courses not in the group are absent. */
function initialLectures(options: OfferingOption[], group?: GroupSchedule) {
  const lectures: Record<string, string[]> = {};
  for (const entry of group?.entries ?? []) {
    const option = options.find((o) => o.offering === entry.offering);
    const saved = [entry.lectureSlot ?? "", entry.lectureSlot2 ?? ""];
    lectures[entry.offering] = saved.slice(
      0,
      option ? slotCount(option, "LECTURE") : 1,
    );
  }
  return lectures;
}

export function GroupForm({
  options: allOptions,
  group,
  doneHref,
  title,
  description,
}: GroupFormProps) {
  // Courses not normally offered this term never appear; saving drops them from an existing group.
  const options = React.useMemo(
    () => allOptions.filter((o) => o.isInSeason),
    [allOptions],
  );
  const { token } = useAuth();
  const navigate = useNavigate();
  const [major, setMajor] = React.useState(group?.major ?? MAJORS[0]);
  const [semester, setSemester] = React.useState(String(group?.semester ?? ""));
  const [groupNumber, setGroupNumber] = React.useState(
    String(group?.groupNumber ?? ""),
  );
  const [lectures, setLectures] = React.useState(() =>
    initialLectures(options, group),
  );
  const [isConfirming, setIsConfirming] = React.useState(false);
  const { isSaving, error, submit } = useFormSubmit();

  const parts: PreviewPart[] = options
    .filter((option) => lectures[option.offering] !== undefined)
    .map((option) => ({ option, slotIds: lectures[option.offering] }));
  const clash = partsClash(parts);

  const toggle = (offering: string, isIncluded: boolean) =>
    setLectures((current) => {
      const next = { ...current };
      const option = options.find((o) => o.offering === offering);
      if (isIncluded) {
        next[offering] = Array<string>(
          option ? slotCount(option, "LECTURE") : 0,
        ).fill("");
      } else delete next[offering];
      return next;
    });

  const pick = (offering: string, index: number, slotId: string) =>
    setLectures((current) => ({
      ...current,
      [offering]: current[offering].map((id, i) => (i === index ? slotId : id)),
    }));

  const unfilled = options.find((option) =>
    lectures[option.offering]?.some((id) => !id),
  );
  const incomplete =
    unfilled && `Choose every lecture slot for ${unfilled.courseCode}.`;

  const hasUnrecommended =
    Number(semester) > 0 &&
    options.some(
      (option) =>
        lectures[option.offering] !== undefined &&
        !isRecommended(option, major, Number(semester)),
    );


  const save = () => {
    if (!token) return;
    setIsConfirming(false);
    void submit(async () => {
      await saveGroup(token, group?._id, {
        major,
        semester: Number(semester),
        groupNumber: Number(groupNumber),
        entries: Object.entries(lectures).map(([offering, slots]) => ({
          offering,
          lectureSlot: slots[0] || null,
          lectureSlot2: slots[1] || null,
        })),
      });
      void navigate(doneHref);
    });
  };

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = clash ?? incomplete;
    if (problem) {
      toast.error(problem);
      return;
    }
    if (hasUnrecommended) setIsConfirming(true);
    else save();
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
        backHref={doneHref}
        backLabel="Back to group schedules"
        isSaveDisabled={isSaving}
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
          isRecommended={
            Number(semester) > 0
              ? (option) => isRecommended(option, major, Number(semester))
              : undefined
          }
        />

        <SchedulePreview
          untitled
          highlightOverlaps
          parts={parts}
          emptyText="Tick a course and pick its lecture to see it here."
        />
      </div>

      <div aria-live="polite" className="shrink-0 empty:hidden">
        {error && (
          <Alert>{error}</Alert>
        )}
      </div>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Course not recommended"
        description="A course not recommended for this semester is in the schedule. Are you sure you want to proceed?"
        confirmLabel="Proceed"
        confirmVariant="default"
        onConfirm={save}
      />
    </form>
  );
}

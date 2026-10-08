import * as React from "react";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { saveGroup } from "../api";
import type { GroupSchedule, OfferingOption } from "../types";
import { findSlotClash, type PreviewPart, searchOfferings } from "../utils";
import { LectureRow } from "./LectureRow";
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
  const [search, setSearch] = React.useState("");
  const [isSearching, setIsSearching] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const parts: PreviewPart[] = options
    .filter((option) => lectures[option.offering] !== undefined)
    .map((option) => ({ option, slotIds: [lectures[option.offering]] }));
  const clash = findSlotClash(
    parts.flatMap(({ option, slotIds }) =>
      option.slots.filter((slot) => slotIds.includes(slot.id)),
    ),
  );
  const visibleOptions = searchOfferings(options, search, Number(semester));

  const toggle = (offering: string, isIncluded: boolean) =>
    setLectures((current) => {
      const next = { ...current };
      if (isIncluded) next[offering] = "";
      else delete next[offering];
      return next;
    });

  const pick = (offering: string, slotId: string) =>
    setLectures((current) => ({ ...current, [offering]: slotId }));

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setIsSaving(true);
    try {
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
        <SectionCard className="pt-3 sm:pt-3 xl:min-h-0">
          {options.length === 0 ? (
            <Alert variant="info">
              No course offerings exist for the current term yet.
            </Alert>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {Object.keys(lectures).length} selected
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={isSearching ? "Close search" : "Search courses"}
                  onClick={() => {
                    setIsSearching((open) => !open);
                    setSearch("");
                  }}
                >
                  {isSearching ? <X /> : <Search />}
                </Button>
              </div>
              {isSearching && (
                <TextField
                  id="course-search"
                  label="Search courses"
                  type="search"
                  autoFocus
                  placeholder="Code or name"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              )}
              {visibleOptions.length === 0 ? (
                <Alert variant="info">No courses match your search.</Alert>
              ) : (
                <div className="xl:relative xl:min-h-72 xl:flex-1">
                  <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1 xl:absolute xl:inset-0">
                    {visibleOptions.map((option) => (
                      <LectureRow
                        key={option.offering}
                        option={option}
                        lectureSlot={lectures[option.offering]}
                        onToggle={(isIncluded) =>
                          toggle(option.offering, isIncluded)
                        }
                        onPick={(slotId) => pick(option.offering, slotId)}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </SectionCard>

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

import { Check, Lock } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

import type { PlanCourse } from "../api";

/** One row of a term: a course of the processed schedule (term in progress), or a remaining course to plan. */
export type TermRow =
  | {
      kind: "registered";
      courseId: string;
      courseCode: string;
      name: string;
      creditHours: number;
    }
  | {
      kind: "course";
      course: PlanCourse;
      isChecked: boolean;
      /** Why it can't be ticked here; null when it can. */
      lockedBecause: string | null;
      /** Missing prerequisite course codes when locked due to prerequisites. */
      missingPrerequisites: string[];
      prerequisiteNotes: { code: string; state: "FAILED" | "IN_PROGRESS" }[];
      notes: string[];
    };

interface PlanCheckboxProps {
  checked: boolean;
  disabled: boolean;
  /** Shows a lock inside the box: the course can't be ticked in this term. */
  isLocked?: boolean;
  label: string;
  onChange?: () => void;
}

/** A tick box that shows a lock inside it when the course can't be planned here. */
function PlanCheckbox({
  checked,
  disabled,
  isLocked = false,
  label,
  onChange,
}: PlanCheckboxProps) {
  return (
    <span className="relative inline-grid size-5 place-items-center align-middle">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        aria-label={label}
        className={cn(
          "size-5 cursor-pointer appearance-none rounded-md border-2 border-border bg-background transition-colors outline-none",
          "checked:border-primary checked:bg-primary hover:border-primary/70",
          "focus-visible:ring-3 focus-visible:ring-ring/50",
          "disabled:cursor-not-allowed disabled:hover:border-border",
          "disabled:checked:border-muted-foreground/40 disabled:checked:bg-muted-foreground/40",
          isLocked && "border-dashed bg-muted",
        )}
      />
      {checked && (
        <Check
          aria-hidden="true"
          className="pointer-events-none absolute size-3.5 text-primary-foreground"
          strokeWidth={3}
        />
      )}
      {isLocked && !checked && (
        <Lock
          aria-hidden="true"
          className="pointer-events-none absolute size-3 text-muted-foreground"
        />
      )}
    </span>
  );
}

const rowId = (row: TermRow) =>
  row.kind === "registered" ? `r-${row.courseId}` : row.course.courseId;

interface TermCoursesProps {
  rows: readonly TermRow[];
  termName: string;
  canEdit: boolean;
  onToggle: (courseId: string) => void;
  /** The term's search, highlighted in the code and name. */
  search?: string;
}

/** The courses of one plan term, with a note on each. */
export function TermCourses({
  rows,
  termName,
  canEdit,
  onToggle,
  search = "",
}: TermCoursesProps) {
  const columns: DataTableColumn<TermRow>[] = [
    {
      key: "pick",
      header: "In plan",
      isCardAside: true,
      className: "w-20",
      cell: (row) =>
        row.kind === "registered" ? (
          <PlanCheckbox
            checked
            disabled
            label={`${row.courseCode} is in this term's processed schedule`}
          />
        ) : (
          <PlanCheckbox
            checked={row.isChecked}
            disabled={
              !canEdit || (!row.isChecked && row.lockedBecause !== null)
            }
            isLocked={!row.isChecked && row.lockedBecause !== null}
            label={
              row.lockedBecause && !row.isChecked
                ? `${row.course.courseCode} is locked: ${row.lockedBecause}`
                : `Plan ${row.course.courseCode} in ${termName}`
            }
            onChange={() => onToggle(row.course.courseId)}
          />
        ),
    },
    {
      key: "course",
      header: "Course",
      isRowHeader: true,
      cell: (row) => {
        const code =
          row.kind === "registered" ? row.courseCode : row.course.courseCode;
        const name = row.kind === "registered" ? row.name : row.course.name;
        const isMuted =
          row.kind === "course" && !row.isChecked && row.lockedBecause !== null;
        return (
          <>
            <span
              className={cn(
                "block font-semibold tabular-nums",
                isMuted && "text-muted-foreground",
              )}
            >
              <Highlight text={code} search={search} />
            </span>
            <span className="block text-sm text-muted-foreground">
              <Highlight text={name} search={search} />
            </span>
          </>
        );
      },
    },
    {
      key: "hours",
      header: "Hours",
      className: "text-right text-sm tabular-nums",
      cell: (row) =>
        row.kind === "registered" ? row.creditHours : row.course.creditHours,
    },
    {
      key: "notes",
      header: "Notes",
      className: "text-sm text-muted-foreground",
      cell: (row) => {
        if (row.kind === "registered")
          return "In this term's finalized schedule";
        if (
          row.notes.length === 0 &&
          row.prerequisiteNotes.length === 0 &&
          !row.lockedBecause
        ) {
          return "—";
        }
        return (
          <ul className="flex flex-col gap-1.5">
            {row.missingPrerequisites.length > 0 ? (
              <li className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                <span>Take</span>
                {row.missingPrerequisites.map((code) => (
                  <StatusPill key={code} className="px-2 py-0.5 tabular-nums">
                    {code}
                  </StatusPill>
                ))}
                <span>first</span>
              </li>
            ) : (
              row.lockedBecause && (
                <li className="font-medium text-foreground">
                  {row.lockedBecause}
                </li>
              )
            )}
            {row.prerequisiteNotes.map((item) => (
              <li
                key={`${item.code}-${item.state}`}
                className="flex flex-wrap items-center gap-1.5"
              >
                <span>Prerequisite</span>
                <StatusPill className="px-2 py-0.5 tabular-nums">
                  {item.code}
                </StatusPill>
                <span>
                  {item.state === "FAILED"
                    ? "was failed"
                    : "is being taken now"}
                </span>
              </li>
            ))}
            {row.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        );
      },
    },
  ];

  return (
    <DataTable
      caption={`Courses for ${termName}`}
      columns={columns}
      rows={rows}
      getRowKey={rowId}
      minWidthClass="min-w-[40rem]"
    />
  );
}

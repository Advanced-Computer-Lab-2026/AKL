import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import {
  formatEnumLabel,
  formatMajor,
} from "@/features/advising-students/labels";

import type { GraduationCandidate } from "../api";
import { ReadinessBadge } from "./ReadinessBadge";

interface CandidateListProps {
  candidates: readonly GraduationCandidate[];
  /** Current search, to highlight what matched. */
  search: string;
  /** Where a student's pages open. */
  getStudentHref: (studentId: string) => string;
}

/** One page of the students who may get a graduation plan. */
export function CandidateList({
  candidates,
  search,
  getStudentHref,
}: CandidateListProps) {
  const columns: DataTableColumn<GraduationCandidate>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (student) => (
        <div className="min-w-0">
          <Link
            to={getStudentHref(student.id)}
            className="rounded-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Highlight text={student.fullName} search={search} />
          </Link>
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
            {student.studentId && (
              <Highlight text={student.studentId} search={search} />
            )}
          </p>
          <p className="min-w-0 truncate text-sm text-muted-foreground">
            <Highlight text={student.email} search={search} />
          </p>
        </div>
      ),
    },
    {
      key: "major",
      header: "Major and semester",
      className: "text-sm",
      cell: (student) => (
        <>
          {student.major ? formatMajor(student.major) : "—"}
          <span className="block text-muted-foreground">
            Semester {student.currentSemester}
          </span>
        </>
      ),
    },
    {
      key: "readiness",
      header: "Readiness",
      isCardAside: true,
      cell: (student) => <ReadinessBadge readiness={student.readiness} />,
    },
    {
      key: "plan",
      header: "Plan",
      className: "text-sm",
      cell: (student) =>
        student.plan ? formatEnumLabel(student.plan.status) : "Not started",
    },
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (student) => (
        <Link
          to={getStudentHref(student.id)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {student.plan ? "Open plan" : "Start plan"}
          <span className="sr-only"> {student.fullName}</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="Students who can get a graduation plan"
      columns={columns}
      rows={candidates}
      getRowKey={(student) => student.id}
      minWidthClass="min-w-[48rem]"
    />
  );
}

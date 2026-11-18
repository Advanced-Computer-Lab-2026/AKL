import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { StatusPill } from "@/components/StatusPill";
import { TransitionLink } from "@/components/TransitionLink";
import { formatMajor } from "@/features/advising-students/labels";

import type { GraduationCandidate } from "../api";
import { PlanStatusPill, planStateOf } from "./PlanStatusPill";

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
          {student.scheduleProcessed ? (
            <TransitionLink
              to={getStudentHref(student.id)}
              state={{ title: student.fullName }}
              sourceId={student.id}
              data-transition-source={student.id}
              className="inline-block rounded-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Highlight text={student.fullName} search={search} />
            </TransitionLink>
          ) : (
            <span className="font-semibold">
              <Highlight text={student.fullName} search={search} />
            </span>
          )}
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
      key: "plan",
      header: "Plan",
      className: "text-sm",
      cell: (student) => (
        <div className="flex flex-col items-start gap-1">
          {student.scheduleProcessed ? (
            <PlanStatusPill state={planStateOf(student.plan)} />
          ) : (
            <>
              <StatusPill tone="muted">
                {student.scheduleReopened
                  ? "Schedule reopened, not finalized yet"
                  : "Schedule not finalized yet"}
              </StatusPill>
              {student.plan && (
                <PlanStatusPill state={planStateOf(student.plan)} />
              )}
            </>
          )}
        </div>
      ),
    },
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      // A plan opens only once this term's schedule is finalized.
      cell: (student) =>
        student.scheduleProcessed ? (
          <TransitionLink
            to={getStudentHref(student.id)}
            state={{ title: student.fullName }}
            sourceId={student.id}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {student.plan ? "Open plan" : "Start plan"}
            <span className="sr-only"> {student.fullName}</span>
          </TransitionLink>
        ) : (
          <span className="text-muted-foreground">Can't open yet</span>
        ),
    },
  ];

  return (
    <DataTable
      caption="Students who can get a graduation plan"
      columns={columns}
      rows={candidates}
      getRowKey={(student) => student.id}
      minWidthClass="min-w-[40rem]"
    />
  );
}

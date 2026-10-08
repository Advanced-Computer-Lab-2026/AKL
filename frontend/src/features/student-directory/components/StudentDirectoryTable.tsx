import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";

interface StudentDirectoryTableProps {
  students: readonly DirectoryStudent[];
  getDetailsHref: (studentId: string) => string;
  /** When set, each row links to that student's schedule. */
  getScheduleHref?: (studentId: string) => string;
  /** Current search, to highlight what matched. */
  search: string;
  /** When set, advising students' rows link to their academic history. */
  getHistoryHref?: (studentId: string) => string;
}

const LINK_CLASS =
  "font-semibold text-primary underline-offset-4 hover:underline";

/** One page of students for the administrator and coordinator. */
export function StudentDirectoryTable({
  students,
  getDetailsHref,
  getScheduleHref,
  search,
  getHistoryHref,
}: StudentDirectoryTableProps) {
  const columns: DataTableColumn<DirectoryStudent>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (student) => (
        <div className="min-w-0">
          <Link
            to={getDetailsHref(student.id)}
            className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Highlight text={student.fullName} search={search} />
          </Link>
          <div className="text-sm text-muted-foreground">
            <span className="tabular-nums">
              <Highlight
                text={student.studentProfile.studentId}
                search={search}
              />
            </span>
            <span className="block truncate">
              <Highlight text={student.email} search={search} />
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      className: "text-sm",
      cell: (student) =>
        formatDirectoryLabel(student.studentProfile.studentType),
    },
    {
      key: "major",
      header: "Major",
      className: "max-w-44 text-sm",
      cell: (student) => formatDirectoryMajor(student.studentProfile.major),
    },
    {
      key: "semester",
      header: "Semester",
      className: "text-sm",
      cell: (student) => student.studentProfile.currentSemester,
    },
    {
      key: "standing",
      header: "Academic standing",
      className: "text-sm",
      cell: (student) =>
        formatDirectoryLabel(student.studentProfile.academicStanding),
    },
    {
      key: "advisor",
      header: "Advisor",
      className: "text-sm",
      cell: (student) =>
        student.studentProfile.assignedAdvisor?.fullName ?? (
          <span className="text-muted-foreground">Not assigned</span>
        ),
    },
    {
      key: "status",
      header: "Workflow status",
      isCardAside: true,
      cell: (student) => (
        <WorkflowStatusBadge status={student.studentProfile.workflowStatus} />
      ),
    },
    {
      key: "blocking",
      header: "Blocking step",
      className: "max-w-56 text-sm",
      cell: (student) =>
        student.studentProfile.blockingStep?.text ?? (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      key: "account",
      header: "Account",
      className: "text-sm",
      cell: (student) => (
        <span
          className={student.isActive ? undefined : "text-muted-foreground"}
        >
          {student.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    ...(getScheduleHref
      ? [
          {
            key: "schedule",
            header: "Schedule",
            isHeaderHidden: true,
            className: "text-right text-sm",
            cell: (student: DirectoryStudent) => (
              <Link to={getScheduleHref(student.id)} className={LINK_CLASS}>
                Schedule
                <span className="sr-only"> for {student.fullName}</span>
              </Link>
            ),
          },
        ]
      : []),
    ...(getHistoryHref
      ? [
          {
            key: "history",
            header: "Academic history",
            isHeaderHidden: true,
            className: "text-right text-sm whitespace-nowrap",
            cell: (student: DirectoryStudent) =>
              student.studentProfile.studentType === "ADVISING" ? (
                <Link to={getHistoryHref(student.id)} className={LINK_CLASS}>
                  Academic history
                  <span className="sr-only"> for {student.fullName}</span>
                </Link>
              ) : null,
          },
        ]
      : []),
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm",
      cell: (student) => (
        <Link to={getDetailsHref(student.id)} className={LINK_CLASS}>
          View details
          <span className="sr-only"> for {student.fullName}</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="GUC students, academic standing, scheduling workflow, blocking step, and account status"
      columns={columns}
      rows={students}
      getRowKey={(student) => student.id}
      minWidthClass="min-w-[80rem]"
    />
  );
}

import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";

interface StudentDirectoryTableProps {
  students: readonly DirectoryStudent[];
  getDetailsHref: (studentId: string) => string;
  getScheduleHref: (studentId: string) => string;
  /** Current search, to highlight what matched. */
  search: string;
}

const LINK_CLASS =
  "font-semibold text-primary underline-offset-4 hover:underline";

/** One page of students for the administrator and coordinator. */
export function StudentDirectoryTable({
  students,
  getDetailsHref,
  getScheduleHref,
  search,
}: StudentDirectoryTableProps) {
  const columns: DataTableColumn<DirectoryStudent>[] = [
    {
      key: "student",
      header: "Student",
      className: "w-70 text-sm",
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
      className: "w-15 text-sm",
      cell: (student) =>
        formatDirectoryLabel(student.studentProfile.studentType),
    },
    {
      key: "major",
      header: "Major",
      className: "w-12 text-sm",
      cell: (student) => formatDirectoryMajor(student.studentProfile.major),
    },
    {
      key: "semester",
      header: "Semester",
      className: "w-20 text-sm",
      cell: (student) => student.studentProfile.currentSemester,
    },
    {
      key: "standing",
      header: "Academic standing",
      className: "w-22 text-sm",
      cell: (student) =>
        formatDirectoryLabel(student.studentProfile.academicStanding),
    },
    {
      key: "advisor",
      header: "Advisor",
      className: "w-25 text-sm",
      cell: (student) =>
        student.studentProfile.assignedAdvisor?.fullName ?? (
          <span className="text-muted-foreground">Not assigned</span>
        ),
    },
    {
      key: "status",
      header: "Workflow status",
      isCardAside: true,
      className: "w-40 text-sm",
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
      key: "updated",
      header: "Last updated",
      className: "w-30 text-right text-sm",
      cell: (student) => {
        const lastUpdatedAt = student.studentProfile.lastUpdatedAt;

        return lastUpdatedAt ? (
          <time dateTime={lastUpdatedAt}>
            {new Date(lastUpdatedAt).toLocaleString()}
          </time>
        ) : (
          <span className="text-muted-foreground">Not updated</span>
        );
      },
    },
    {
      key: "account",
      header: "",
      className: "w-10 text-righttext-sm",
      cell: (student) => (
        <span className={student.isActive ? "text-green-500" : "text-red-500"}>
          {student.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "schedule",
      header: "",
      className: "text-right text-sm",
      cell: (student) => (
        <Link to={getScheduleHref(student.id)} className={LINK_CLASS}>
          Schedule
          <span className="sr-only"> for {student.fullName}</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="GUC students, academic standing, scheduling workflow, blocking step, last update time, and account status"
      columns={columns}
      rows={students}
      getRowKey={(student) => student.id}
      minWidthClass="min-w-0"
      tableFixed
    />
  );
}

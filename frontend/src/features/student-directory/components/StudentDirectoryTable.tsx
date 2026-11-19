import { Link } from "react-router";

import { AccountStatusBadge } from "@/components/AccountStatusBadge";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { LastUpdated } from "@/components/LastUpdated";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";

interface StudentDirectoryTableProps {
  students: readonly DirectoryStudent[];
  getDetailsHref: (studentId: string) => string;
  /** Current search, to highlight what matched. */
  search: string;
}

const LINK_CLASS =
  "font-semibold text-primary underline-offset-4 hover:underline";

/** One page of students for the administrator and coordinator. */
export function StudentDirectoryTable({
  students,
  getDetailsHref,
  search,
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
                text={student.studentProfile?.studentId ?? ""}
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
        formatDirectoryLabel(student.studentProfile?.studentType ?? "NORMAL"),
    },
    {
      key: "major",
      header: "Major",
      className: "max-w-44 text-sm",
      cell: (student) =>
        formatDirectoryMajor(student.studentProfile?.major ?? ""),
    },
    {
      key: "semester",
      header: "Semester",
      className: "text-sm",
      cell: (student) => student.studentProfile?.currentSemester ?? "-",
    },
    {
      key: "standing",
      header: "Academic standing",
      className: "text-sm",
      cell: (student) =>
        formatDirectoryLabel(
          student.studentProfile?.academicStanding ?? "GOOD_ACADEMIC_STANDING",
        ),
    },
    {
      key: "advisor",
      header: "Advisor",
      className: "text-sm",
      cell: (student) =>
        student.studentProfile?.assignedAdvisor?.fullName ?? (
          <span className="text-muted-foreground">Not assigned</span>
        ),
    },
    {
      key: "status",
      header: "Workflow status",
      isCardAside: true,
      cell: (student) => (
        <WorkflowStatusBadge
          status={student.studentProfile?.workflowStatus ?? "PROCESSED"}
        />
      ),
    },
    {
      key: "blocking",
      header: "Blocking step",
      className: "max-w-56 text-sm",
      cell: (student) =>
        student.studentProfile?.blockingStep?.text ?? (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      key: "updated",
      header: "Last updated",
      className: "text-right text-sm",
      // May wrap onto two lines so the column stays narrow.
      cell: (student) => (
        <LastUpdated
          iso={student.studentProfile?.lastUpdatedAt ?? null}
          className="whitespace-normal"
        />
      ),
    },
    {
      key: "account",
      header: "Account",
      className: "text-sm",
      cell: (student) => <AccountStatusBadge isActive={student.isActive} />,
    },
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

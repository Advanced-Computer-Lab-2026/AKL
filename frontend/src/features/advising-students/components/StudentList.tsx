import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { AdvisingStudent } from "../api";
import { formatEnumLabel, formatMajor } from "../labels";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { PendingRequests } from "./PendingRequests";
import { StudentIdentity } from "./StudentIdentity";

interface StudentListProps {
  students: readonly AdvisingStudent[];
  caption: string;
  /** Current search, to highlight what matched. */
  search: string;
  /** When set, each student's name and a "View details" link open their advising details (Req 39). */
  getDetailsHref?: (studentId: string) => string;
  /** When set, each student links to their academic history. */
  getHistoryHref?: (studentId: string) => string;
  /** When set, each student links to their schedule. */
  getScheduleHref?: (studentId: string) => string;
}

/**
 * One page of advising students. The logged-in advisor's own students get an
 * accent bar on the left (and "You" in the advisor column). A student's name
 * and "View details" open their advising details (Req 39).
 */
export function StudentList({
  students,
  caption,
  search,
  getDetailsHref,
  getHistoryHref,
  getScheduleHref,
}: StudentListProps) {
  const columns: DataTableColumn<AdvisingStudent>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (student) => (
        <StudentIdentity
          student={student}
          search={search}
          detailsHref={getDetailsHref?.(student.id)}
        />
      ),
    },
    {
      key: "major",
      header: "Major",
      className: "max-w-44 text-sm",
      cell: (student) => (student.major ? formatMajor(student.major) : "—"),
    },
    {
      key: "reason",
      header: "Advising reason",
      className: "text-sm",
      cell: (student) =>
        student.advisingReason ? formatEnumLabel(student.advisingReason) : "—",
    },
    {
      key: "advisor",
      header: "Assigned advisor",
      cell: (student) => <AssignedAdvisor student={student} />,
    },
    {
      key: "status",
      header: "Schedule status",
      isCardAside: true,
      cell: (student) => (
        <WorkflowStatusBadge status={student.workflowStatus} />
      ),
    },
    {
      key: "blocking",
      header: "Blocking step",
      className: "max-w-56 text-sm",
      cell: (student) => (
        <BlockingStep step={student.blockingStep} isMine={student.isMine} />
      ),
    },
    {
      key: "pending",
      header: "Pending request",
      className: "text-sm",
      cell: (student) => (
        <PendingRequests types={student.pendingRequestTypes} />
      ),
    },
    {
      key: "updated",
      header: "Last updated",
      className: "text-right text-sm",
      cell: (student) => <LastUpdated iso={student.lastUpdatedAt} />,
    },
    ...(getDetailsHref
      ? [
          {
            key: "details",
            header: "Details",
            isHeaderHidden: true,
            className: "text-right text-sm whitespace-nowrap",
            cell: (student: AdvisingStudent) => (
              <Link
                to={getDetailsHref(student.id)}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                View details
                <span className="sr-only"> for {student.fullName}</span>
              </Link>
            ),
          },
        ]
      : []),
    ...(getScheduleHref
      ? [
          {
            key: "schedule",
            header: "Schedule",
            isHeaderHidden: true,
            className: "text-right text-sm whitespace-nowrap",
            cell: (student: AdvisingStudent) => (
              <Link
                to={getScheduleHref(student.id)}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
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
            cell: (student: AdvisingStudent) => (
              <Link
                to={getHistoryHref(student.id)}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Academic history
                <span className="sr-only"> for {student.fullName}</span>
              </Link>
            ),
          },
        ]
      : []),
  ];

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={students}
      getRowKey={(student) => student.id}
      isRowAccented={(student) => student.isMine}
      minWidthClass="min-w-[78rem]"
    />
  );
}

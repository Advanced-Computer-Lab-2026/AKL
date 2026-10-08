import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";

interface StudentDirectoryTableProps {
  students: DirectoryStudent[];
  getDetailsHref: (studentId: string) => string;
  /** When set, each row links to that student's schedule. */
  getScheduleHref?: (studentId: string) => string;
  /** When set, advising students' rows link to their academic history. */
  getHistoryHref?: (studentId: string) => string;
}

function WorkflowBadge({ status }: { status: string }) {
  return (
    <span className="inline-flex rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground">
      {formatDirectoryLabel(status)}
    </span>
  );
}

export function StudentDirectoryTable({
  students,
  getDetailsHref,
  getScheduleHref,
  getHistoryHref,
}: StudentDirectoryTableProps) {
  return (
    <SectionCard
      title="GUC students"
      aside={
        <span className="text-sm text-muted-foreground">
          {students.length} {students.length === 1 ? "student" : "students"}
        </span>
      }
    >
      <div className="relative -mx-5 min-h-0 overflow-auto sm:-mx-6">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <caption className="sr-only">
            GUC students, academic standing, scheduling workflow, blocking step,
            and account status
          </caption>
          <thead className="sticky top-0 z-10">
            <tr className="border-y border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <th scope="col" className="px-5 py-3 sm:px-6">
                Student
              </th>
              <th scope="col" className="px-4 py-3">
                Type
              </th>
              <th scope="col" className="px-4 py-3">
                Major
              </th>
              <th scope="col" className="px-4 py-3">
                Semester
              </th>
              <th scope="col" className="px-4 py-3">
                Academic standing
              </th>
              <th scope="col" className="px-4 py-3">
                Advisor
              </th>
              <th scope="col" className="px-4 py-3">
                Workflow status
              </th>
              <th scope="col" className="px-4 py-3">
                Blocking step
              </th>
              <th scope="col" className="px-4 py-3">
                Account
              </th>
              {getScheduleHref && (
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Schedule</span>
                </th>
              )}
              {getHistoryHref && (
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Academic history</span>
                </th>
              )}
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const profile = student.studentProfile;
              return (
                <tr
                  key={student.id}
                  className="border-b border-border last:border-b-0"
                >
                  <th scope="row" className="px-5 py-4 font-medium sm:px-6">
                    <Link
                      to={getDetailsHref(student.id)}
                      className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {student.fullName}
                    </Link>
                    <div className="text-xs font-normal text-muted-foreground">
                      {profile.studentId} · {student.email}
                    </div>
                  </th>
                  <td className="px-4 py-4">
                    {formatDirectoryLabel(profile.studentType)}
                  </td>
                  <td className="px-4 py-4">
                    {formatDirectoryMajor(profile.major)}
                  </td>
                  <td className="px-4 py-4">
                    Semester {profile.currentSemester}
                  </td>
                  <td className="px-4 py-4">
                    {formatDirectoryLabel(profile.academicStanding)}
                  </td>
                  <td className="px-4 py-4">
                    {profile.assignedAdvisor?.fullName ?? (
                      <span className="text-muted-foreground">
                        Not assigned
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <WorkflowBadge status={profile.workflowStatus} />
                  </td>
                  <td className="px-4 py-4">
                    {profile.blockingStep ? (
                      profile.blockingStep.text
                    ) : (
                      <span className="text-muted-foreground">None</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={
                        student.isActive
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }
                    >
                      {student.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {getScheduleHref && (
                    <td className="px-4 py-4 text-right">
                      <Link
                        to={getScheduleHref(student.id)}
                        className="font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        Schedule
                        <span className="sr-only"> for {student.fullName}</span>
                      </Link>
                    </td>
                  )}
                  {getHistoryHref && (
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      {profile.studentType === "ADVISING" && (
                        <Link
                          to={getHistoryHref(student.id)}
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          Academic history
                          <span className="sr-only">
                            {" "}
                            for {student.fullName}
                          </span>
                        </Link>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-4 text-right">
                    <Link
                      to={getDetailsHref(student.id)}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      View details
                      <span className="sr-only"> for {student.fullName}</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

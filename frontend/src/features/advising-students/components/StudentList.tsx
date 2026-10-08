import type { AdvisingStudent } from "../api";
import { StudentCard } from "./StudentCard";
import { StudentRow } from "./StudentRow";

interface StudentListProps {
  students: readonly AdvisingStudent[];
  caption: string;
  /** Current search, to highlight what matched. */
  search: string;
  /** When set, each student links to their academic history. */
  getHistoryHref?: (studentId: string) => string;
  /** When set, each student links to their schedule. */
  getScheduleHref?: (studentId: string) => string;
}

const COLUMNS = [
  { label: "Student", className: "px-5" },
  { label: "Assigned advisor", className: "px-4" },
  { label: "Workflow status", className: "px-4" },
  { label: "Blocking step", className: "px-4" },
  { label: "Last updated", className: "px-5 text-right" },
] as const;

/** One page of students: a table on wide screens, a stacked list on phones. */
export function StudentList({
  students,
  caption,
  search,
  getHistoryHref,
  getScheduleHref,
}: StudentListProps) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[52rem] border-collapse text-left text-base">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-sm text-muted-foreground">
            <tr>
              {COLUMNS.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className={`${column.className} py-2.5 font-semibold`}
                >
                  {column.label}
                </th>
              ))}
              {getScheduleHref && (
                <th scope="col" className="px-5 py-2.5">
                  <span className="sr-only">Schedule</span>
                </th>
              )}
              {getHistoryHref && (
                <th scope="col" className="px-5 py-2.5">
                  <span className="sr-only">Academic history</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                search={search}
                historyHref={getHistoryHref?.(student.id)}
                scheduleHref={getScheduleHref?.(student.id)}
              />
            ))}
          </tbody>
        </table>
      </div>

      <ul className="md:hidden" aria-label={caption}>
        {students.map((student) => (
          <StudentCard
            key={student.id}
            student={student}
            search={search}
            historyHref={getHistoryHref?.(student.id)}
            scheduleHref={getScheduleHref?.(student.id)}
          />
        ))}
      </ul>
    </>
  );
}

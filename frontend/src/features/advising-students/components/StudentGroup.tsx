import { SectionCard } from "@/components/SectionCard";

import type { AdvisingStudent } from "../api";
import { StudentCard } from "./StudentCard";
import { StudentRow } from "./StudentRow";

interface StudentGroupProps {
  title: string;
  students: readonly AdvisingStudent[];
  emptyMessage: string;
}

const COLUMNS = [
  { label: "Student", align: "left" },
  { label: "Assigned advisor", align: "left" },
  { label: "Workflow status", align: "left" },
  { label: "Blocking step", align: "left" },
  { label: "Last updated", align: "right" },
] as const;

/** One group of students: a table on wide screens, cards on phones. */
export function StudentGroup({
  title,
  students,
  emptyMessage,
}: StudentGroupProps) {
  return (
    <SectionCard
      title={title}
      aside={
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold tabular-nums">
          {students.length}
          <span className="sr-only"> students</span>
        </span>
      }
    >
      {students.length === 0 ? (
        <p className="text-base text-muted-foreground">{emptyMessage}</p>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border md:block">
            <table className="w-full border-collapse text-left text-base">
              <caption className="sr-only">{title}</caption>
              <thead className="bg-muted text-sm text-muted-foreground">
                <tr>
                  {COLUMNS.map((column) => (
                    <th
                      key={column.label}
                      scope="col"
                      className={
                        column.align === "right"
                          ? "px-4 py-2.5 text-right font-semibold"
                          : "px-4 py-2.5 font-semibold"
                      }
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <StudentRow key={student.id} student={student} />
                ))}
              </tbody>
            </table>
          </div>

          <ul className="flex flex-col gap-3 md:hidden">
            {students.map((student) => (
              <StudentCard key={student.id} student={student} />
            ))}
          </ul>
        </>
      )}
    </SectionCard>
  );
}

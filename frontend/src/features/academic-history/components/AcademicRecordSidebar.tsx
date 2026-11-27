import { SectionCard } from "@/components/SectionCard";

import { formatGpa, sumCreditHours } from "../labels";
import type { AcademicHistory } from "../types";

interface AcademicRecordSidebarProps {
  history: AcademicHistory;
}

/** One count in the Course results card: label on the left, number on the right. */
function CountRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * The narrow column beside the Courses card for staff, styled like the
 * student's Details tab: the GPA and earned hours, then a count of courses by
 * result. Advisor, major and semester live on the Details tab, so they are not
 * repeated here.
 */
export function AcademicRecordSidebar({ history }: AcademicRecordSidebarProps) {
  const { student, completedCourses, currentCourses, remainingCourses } =
    history;
  const passed = completedCourses.filter(
    (course) => course.status === "PASSED",
  );
  const failed = completedCourses.filter(
    (course) => course.status === "FAILED",
  ).length;
  const unattended = completedCourses.filter(
    (course) => course.status === "UNATTENDED",
  ).length;

  return (
    <>
      <SectionCard title="Academic record">
        <div className="flex flex-col gap-3">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-4xl font-semibold tabular-nums">
              {formatGpa(student.gpa)}
            </span>
            <span className="text-muted-foreground">GPA</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {/* Counted from the passed courses, so it matches the Courses list. */}
            <span className="font-semibold text-foreground tabular-nums">
              {sumCreditHours(passed)}
            </span>{" "}
            credit hours earned · Semester {student.currentSemester}
          </p>
        </div>
      </SectionCard>

      <SectionCard title="Course results">
        <dl className="flex flex-col divide-y divide-border">
          <CountRow label="Passed" value={passed.length} />
          <CountRow label="Failed" value={failed} />
          {unattended > 0 && <CountRow label="Unattended" value={unattended} />}
          <CountRow label="Current" value={currentCourses.length} />
          <CountRow label="Remaining" value={remainingCourses.length} />
        </dl>
      </SectionCard>
    </>
  );
}

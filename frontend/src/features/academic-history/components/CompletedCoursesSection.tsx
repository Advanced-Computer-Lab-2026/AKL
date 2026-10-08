import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import {
  GRADE_LABEL,
  STATUS_LABEL,
  formatTerm,
  sumCreditHours,
} from "../labels";
import type { CompletedCourse } from "../types";
import { CourseName } from "./CourseName";
import { CourseTable, type CourseColumn } from "./CourseTable";

const COLUMNS: CourseColumn<CompletedCourse>[] = [
  { header: "Course", cell: (course) => <CourseName {...course} /> },
  {
    header: "Term",
    cell: ({ term }) => (
      <span className="whitespace-nowrap">{formatTerm(term)}</span>
    ),
  },
  {
    header: "Status",
    cell: ({ status }) => (
      <span
        className={cn(
          "rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
          status === "PASSED"
            ? "bg-pill text-pill-foreground"
            : "bg-pill-urgent text-pill-urgent-foreground",
        )}
      >
        {STATUS_LABEL[status]}
      </span>
    ),
  },
  {
    header: "Credit hours",
    cell: (course) => course.creditHours,
    isNumeric: true,
  },
  {
    header: "Grade",
    cell: ({ result }) =>
      result ? (
        <span className="whitespace-nowrap">
          <span className="font-semibold">{GRADE_LABEL[result.grade]}</span>{" "}
          <span className="text-muted-foreground">
            ({result.gradePoints.toFixed(1)})
          </span>
        </span>
      ) : (
        <span className="text-muted-foreground">No grade</span>
      ),
    isNumeric: true,
  },
];

interface CompletedCoursesSectionProps {
  courses: CompletedCourse[];
}

/** Every finished attempt, in term order (the server sorts them). */
export function CompletedCoursesSection({
  courses,
}: CompletedCoursesSectionProps) {
  const passed = courses.filter((course) => course.status === "PASSED");

  return (
    <SectionCard
      title="Completed courses"
      aside={
        <span className="text-sm text-muted-foreground">
          {passed.length} passed · {sumCreditHours(passed)} credit hours
        </span>
      }
    >
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No completed courses yet.
        </p>
      ) : (
        <CourseTable
          caption="Completed courses with grades"
          columns={COLUMNS}
          courses={courses}
          getKey={({ courseId, term }) =>
            `${courseId}-${term?.academicYear}-${term?.season}`
          }
        />
      )}
    </SectionCard>
  );
}

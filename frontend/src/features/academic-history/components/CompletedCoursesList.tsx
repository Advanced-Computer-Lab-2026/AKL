import { cn } from "@/lib/utils";
import { Pagination } from "@/components/Pagination";
import { useClientPagination } from "@/hooks/useClientPagination";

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

interface CompletedCoursesListProps {
  courses: CompletedCourse[];
}

/** Every finished attempt, in term order (the server sorts them). */
export function CompletedCoursesList({ courses }: CompletedCoursesListProps) {
  const { pageItems, meta, setPage, setPageSize } =
    useClientPagination(courses);
  const passed = courses.filter((course) => course.status === "PASSED");

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {passed.length} passed · {sumCreditHours(passed)} credit hours
      </p>
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No completed courses yet.
        </p>
      ) : (
        <>
          <CourseTable
            caption="Completed courses with grades"
            columns={COLUMNS}
            courses={pageItems}
            getKey={({ courseId, term }) =>
              `${courseId}-${term?.academicYear}-${term?.season}`
            }
          />
          <div className="mt-4">
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </>
      )}
    </div>
  );
}

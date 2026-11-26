import { BookOpen } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Pagination } from "@/components/Pagination";
import { useClientPagination } from "@/hooks/useClientPagination";
import type { CurrentCourse } from "../types";
import { CourseCount } from "./CourseCount";
import { CourseName } from "./CourseName";
import { CourseTable, type CourseColumn } from "./CourseTable";

const COLUMNS: CourseColumn<CurrentCourse>[] = [
  { header: "Course", cell: (course) => <CourseName {...course} /> },
  {
    header: "Credit hours",
    cell: (course) => course.creditHours,
    isNumeric: true,
  },
];

interface CurrentCoursesListProps {
  courses: CurrentCourse[];
}

export function CurrentCoursesList({ courses }: CurrentCoursesListProps) {
  const { pageItems, meta, setPage, setPageSize } =
    useClientPagination(courses);

  return (
    <div className="flex flex-col gap-3">
      <CourseCount courses={courses} />
      {courses.length === 0 ? (
        <ListEmptyState
          icon={BookOpen}
          message="Not registered in any courses this term."
          className="m-0"
        />
      ) : (
        <>
          <CourseTable
            caption="Courses registered this term"
            columns={COLUMNS}
            courses={pageItems}
            getKey={(course) => course.courseId}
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

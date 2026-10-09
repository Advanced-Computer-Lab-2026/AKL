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
  return (
    <div className="flex flex-col gap-3">
      <CourseCount courses={courses} />
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Not registered in any courses this term.
        </p>
      ) : (
        <CourseTable
          caption="Courses registered this term"
          columns={COLUMNS}
          courses={courses}
          getKey={(course) => course.courseId}
        />
      )}
    </div>
  );
}

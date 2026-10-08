import { SectionCard } from "@/components/SectionCard";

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

interface CurrentCoursesSectionProps {
  courses: CurrentCourse[];
}

export function CurrentCoursesSection({ courses }: CurrentCoursesSectionProps) {
  return (
    <SectionCard
      title="Current courses"
      aside={<CourseCount courses={courses} />}
    >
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
    </SectionCard>
  );
}

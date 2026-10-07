import type { RegisteredCourse } from "../api";
import { CourseRow } from "./CourseRow";

interface CoursesTableProps {
  courses: readonly RegisteredCourse[];
}

export function CoursesTable({ courses }: CoursesTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[28rem] border-collapse text-left text-base">
        <caption className="sr-only">
          Registered courses and credit hours
        </caption>
        <thead className="bg-muted text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              Course code
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Course name
            </th>
            <th scope="col" className="px-4 py-3 text-right font-semibold">
              Credit hours
            </th>
          </tr>
        </thead>
        <tbody>
          {courses.map((course) => (
            <CourseRow key={course.courseCode} course={course} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

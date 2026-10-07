import type { RegisteredCourse } from "../api";

interface CourseRowProps {
  course: RegisteredCourse;
}

/**
 * One course row. Kept as its own component, keyed by course code, so a later
 * requirement can add row selection here without touching the table.
 */
export function CourseRow({ course }: CourseRowProps) {
  return (
    <tr className="border-t border-border">
      <td className="px-4 py-3 font-semibold whitespace-nowrap">
        {course.courseCode}
      </td>
      <td className="px-4 py-3">{course.name}</td>
      <td className="px-4 py-3 text-right tabular-nums">
        {course.creditHours}
      </td>
    </tr>
  );
}

import { SelectField } from "@/components/SelectField";

import type { CourseWithTutors } from "../types";

interface CourseFilterFieldProps {
  id: string;
  courses: CourseWithTutors[];
  value: string;
  onChange: (courseId: string) => void;
}

/** Picks one course that has tutors, or every course. */
export function CourseFilterField({ id, courses, value, onChange }: CourseFilterFieldProps) {
  return (
    <SelectField id={id} label="Course" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All courses</option>
      {courses.map((course) => (
        <option key={course.id} value={course.id}>
          {course.code} · {course.name} ({course.tutors})
        </option>
      ))}
    </SelectField>
  );
}

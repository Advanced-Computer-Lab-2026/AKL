import type { CourseSummary } from "../types";

type CourseNameProps = Pick<CourseSummary, "courseCode" | "name">;

export function CourseName({ courseCode, name }: CourseNameProps) {
  return (
    <>
      <span className="block font-semibold whitespace-nowrap">
        {courseCode}
      </span>
      <span className="block text-muted-foreground">{name}</span>
    </>
  );
}

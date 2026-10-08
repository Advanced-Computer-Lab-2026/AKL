import { sumCreditHours } from "../labels";

interface CourseCountProps {
  courses: readonly { creditHours: number }[];
}

/** "4 courses · 22 credit hours", shown next to a section title. */
export function CourseCount({ courses }: CourseCountProps) {
  const count = courses.length;

  return (
    <span className="text-sm text-muted-foreground">
      {count} {count === 1 ? "course" : "courses"} · {sumCreditHours(courses)}{" "}
      credit hours
    </span>
  );
}

interface CourseListProps {
  title: string;
  courses: readonly { code: string; name: string }[];
}

/** Course codes with their names, under a short heading; nothing when there are none. */
export function CourseList({ title, courses }: CourseListProps) {
  if (courses.length === 0) return null;

  return (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="mt-1 text-sm">
        {courses.map((course) => (
          <li key={course.code}>
            <span className="font-semibold tabular-nums">{course.code}</span>{" "}
            <span className="text-muted-foreground">{course.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

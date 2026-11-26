import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import type { useRegisteredCourses } from "@/features/student-courses";
import { cn } from "@/lib/utils";

const SQUARES = ["bg-course-1", "bg-course-2", "bg-course-3"];

interface MyCoursesCardProps {
  courses: ReturnType<typeof useRegisteredCourses>;
}

export function MyCoursesCard({ courses }: MyCoursesCardProps) {
  const { state, retry } = courses;

  return (
    <SectionCard title="My courses" className="flex-1">
      {state.status === "loading" && <IconLoader label="Loading courses" />}
      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && state.data.courses.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No registered courses to show yet.
        </p>
      )}
      {state.status === "ready" && (
        <ul className="flex flex-col gap-3">
          {state.data.courses.map((course, index) => (
            <li
              key={course.courseId}
              className="flex items-center gap-2.5 text-sm"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-3 shrink-0 rounded-sm",
                  SQUARES[index % SQUARES.length],
                )}
              />
              <span>
                <b>{course.courseCode}</b> {course.name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

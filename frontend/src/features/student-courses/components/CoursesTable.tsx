import * as React from "react";

import type { RegisteredCourse } from "../api";
import { CourseDetailsDialog } from "./CourseDetailsDialog";
import { CourseRow } from "./CourseRow";

interface CoursesTableProps {
  courses: readonly RegisteredCourse[];
}

export function CoursesTable({ courses }: CoursesTableProps) {
  const [selected, setSelected] = React.useState<RegisteredCourse | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLElement | null>(null);

  const handleSelect = (course: RegisteredCourse, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setSelected(course);
    setIsOpen(true);
  };

  return (
    <>
      <div className="relative min-h-0 overflow-auto rounded-xl border border-border">
        <table className="w-full min-w-[28rem] border-collapse text-left text-base">
          <caption className="sr-only">
            Registered courses and credit hours
          </caption>
          <thead className="sticky top-0 z-10 bg-muted text-xs tracking-wide text-muted-foreground uppercase">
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
              <CourseRow
                key={course.courseId}
                course={course}
                onSelect={handleSelect}
              />
            ))}
          </tbody>
        </table>
      </div>

      <CourseDetailsDialog
        course={selected}
        open={isOpen}
        onOpenChange={setIsOpen}
        returnFocusTo={triggerRef}
      />
    </>
  );
}

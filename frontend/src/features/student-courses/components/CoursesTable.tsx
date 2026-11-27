import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";

import type { RegisteredCourse } from "../api";
import { CourseDetailsDialog } from "./CourseDetailsDialog";

/** The row's button, with no underline: the row's hover shows it opens. */
const COURSE_NAME_ACTION_CLASS =
  "-mx-1 inline-flex items-center rounded-md px-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/60";

interface CoursesTableProps {
  courses: readonly RegisteredCourse[];
  search?: string;
}

export function CoursesTable({ courses, search = "" }: CoursesTableProps) {
  const [selected, setSelected] = React.useState<RegisteredCourse | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLElement | null>(null);

  const handleSelect = (course: RegisteredCourse, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setSelected(course);
    setIsOpen(true);
  };

  const columns: DataTableColumn<RegisteredCourse>[] = [
    {
      key: "code",
      header: "Course code",
      isRowHeader: true,
      className: "font-semibold whitespace-nowrap",
      cell: (course) => <Highlight text={course.courseCode} search={search} />,
    },
    {
      key: "name",
      header: "Course name",
      // The name opens the course's lecture, tutorial and lab details. The
      // whole row is clickable, so the name carries no underline or arrow.
      cell: (course) => (
        <button
          type="button"
          aria-haspopup="dialog"
          data-row-action
          onClick={(event) => handleSelect(course, event.currentTarget)}
          className={COURSE_NAME_ACTION_CLASS}
        >
          <span>
            <Highlight text={course.name} search={search} />
          </span>
          <span className="sr-only">, view lecture, tutorial and lab</span>
        </button>
      ),
    },
    {
      key: "credits",
      header: "Credit hours",
      className: "text-right tabular-nums",
      cell: (course) => course.creditHours,
    },
  ];

  return (
    <>
      <DataTable
        caption="Registered courses and credit hours"
        columns={columns}
        rows={courses}
        getRowKey={(course) => course.courseId}
        minWidthClass="min-w-[28rem]"
      />

      <CourseDetailsDialog
        course={selected}
        open={isOpen}
        onOpenChange={setIsOpen}
        returnFocusTo={triggerRef}
      />
    </>
  );
}

import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { ROW_ACTION_CLASS, RowActionLabel } from "@/components/RowActionLabel";

import type { RegisteredCourse } from "../api";
import { CourseDetailsDialog } from "./CourseDetailsDialog";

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
      // The name opens the course's lecture, tutorial and lab details.
      cell: (course) => (
        <button
          type="button"
          aria-haspopup="dialog"
          data-row-action
          onClick={(event) => handleSelect(course, event.currentTarget)}
          className={ROW_ACTION_CLASS}
        >
          <RowActionLabel>
            <Highlight text={course.name} search={search} />
          </RowActionLabel>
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

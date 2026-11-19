import { ChevronRight } from "lucide-react";
import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";

import type { RegisteredCourse } from "../api";
import { CourseDetailsDialog } from "./CourseDetailsDialog";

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

  const columns: DataTableColumn<RegisteredCourse>[] = [
    {
      key: "code",
      header: "Course code",
      isRowHeader: true,
      className: "font-semibold whitespace-nowrap",
      cell: (course) => course.courseCode,
    },
    {
      key: "name",
      header: "Course name",
      // The name opens the course's lecture, tutorial and lab details.
      cell: (course) => (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => handleSelect(course, event.currentTarget)}
          className="group/name -mx-1 inline-flex items-center gap-1 rounded-md px-1 text-left underline decoration-border decoration-2 underline-offset-4 transition-colors outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none"
        >
          {course.name}
          <span className="sr-only">, view lecture, tutorial and lab</span>
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-foreground motion-reduce:transition-none"
          />
        </button>
      ),
    },
    {
      key: "credits",
      header: "Credit hours",
      className: "text-right tabular-nums",
      cell: (course) => course.creditHours,
    },
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (course) => (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => handleSelect(course, event.currentTarget)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          View details
          <span className="sr-only"> for {course.name}</span>
        </button>
      ),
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

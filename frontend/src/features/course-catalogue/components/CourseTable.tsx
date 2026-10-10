import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

import { COURSE_TYPE_LABEL } from "../labels";
import type { CatalogueCourse } from "../types";

interface CourseTableProps {
  courses: readonly CatalogueCourse[];
  /** Builds the edit link for a course. */
  getEditHref: (courseId: string) => string;
  onView: (course: CatalogueCourse) => void;
  onDelete: (course: CatalogueCourse) => void;
  onRestore: (course: CatalogueCourse) => void;
  /** Current search, to highlight what matched. */
  search: string;
}

export function CourseTable({
  courses,
  getEditHref,
  onView,
  onDelete,
  onRestore,
  search,
}: CourseTableProps) {
  const columns: DataTableColumn<CatalogueCourse>[] = [
    {
      key: "code",
      header: "Code",
      isRowHeader: true,
      cell: (course) => (
        <button
          type="button"
          onClick={() => onView(course)}
          className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          <Highlight text={course.code} search={search} />
          <span className="sr-only"> details</span>
        </button>
      ),
    },
    {
      key: "name",
      header: "Name",
      cell: (course) => <Highlight text={course.name} search={search} />,
    },
    {
      key: "type",
      header: "Type",
      cell: (course) => COURSE_TYPE_LABEL[course.courseType],
    },
    {
      key: "majors",
      header: "Majors",
      cell: (course) => course.majors.join(", "),
    },
    {
      key: "semester",
      header: "Semester",
      cell: (course) => course.recommendedSemester,
    },
    {
      key: "credits",
      header: "Credits",
      cell: (course) => course.totalCreditHours,
    },
    {
      key: "status",
      header: "Status",
      cell: (course) => (
        <StatusPill tone={course.isAvailable ? "default" : "muted"}>
          {course.isAvailable ? "Available" : "Deleted"}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (course) => (
        <div className="flex items-center justify-end gap-3">
          <Link
            to={getEditHref(course.id)}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Edit
            <span className="sr-only"> {course.code}</span>
          </Link>
          {course.isAvailable ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onDelete(course)}
            >
              Delete
              <span className="sr-only"> {course.code}</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRestore(course)}
            >
              Restore
              <span className="sr-only"> {course.code}</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      caption="Course catalogue"
      columns={columns}
      rows={courses}
      getRowKey={(course) => course.id}
    />
  );
}

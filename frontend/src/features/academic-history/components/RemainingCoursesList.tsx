import { CheckCircle2 } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Pagination } from "@/components/Pagination";
import { useClientPagination } from "@/hooks/useClientPagination";

import { SEASON_LABEL } from "../labels";
import type { RemainingCourse } from "../types";
import { CourseCount } from "./CourseCount";
import { CourseName } from "./CourseName";
import { CourseTable, type CourseColumn } from "./CourseTable";
import { PrerequisiteList } from "./PrerequisiteList";

const COLUMNS: CourseColumn<RemainingCourse>[] = [
  { header: "Course", cell: (course) => <CourseName {...course} /> },
  {
    header: "Credit hours",
    cell: (course) => course.creditHours,
    isNumeric: true,
  },
  {
    header: "Prerequisites",
    cell: ({ prerequisites }) => (
      <PrerequisiteList prerequisites={prerequisites} />
    ),
  },
  {
    header: "Offered in",
    cell: ({ offeringSeasons }) =>
      offeringSeasons.map((season) => SEASON_LABEL[season]).join(", "),
  },
];

interface RemainingCoursesListProps {
  courses: RemainingCourse[];
}

export function RemainingCoursesList({ courses }: RemainingCoursesListProps) {
  const { pageItems, meta, setPage, setPageSize } =
    useClientPagination(courses);

  return (
    <div className="flex flex-col gap-3">
      <CourseCount courses={courses} />
      {courses.length === 0 ? (
        <ListEmptyState
          icon={CheckCircle2}
          message="No remaining courses. Every course in the plan is completed or in progress."
          className="m-0"
        />
      ) : (
        <>
          <CourseTable
            caption="Remaining courses with prerequisites and offering season"
            columns={COLUMNS}
            courses={pageItems}
            getKey={(course) => course.courseId}
          />
          <div className="mt-4">
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </>
      )}
    </div>
  );
}

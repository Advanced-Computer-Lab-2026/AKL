import { SectionCard } from "@/components/SectionCard";

import { SEASON_LABEL } from "../labels";
import type { RemainingCourse } from "../types";
import { CourseCount } from "./CourseCount";
import { CourseName } from "./CourseName";
import { CourseTable, type CourseColumn } from "./CourseTable";

const COLUMNS: CourseColumn<RemainingCourse>[] = [
  { header: "Course", cell: (course) => <CourseName {...course} /> },
  {
    header: "Credit hours",
    cell: (course) => course.creditHours,
    isNumeric: true,
  },
  {
    header: "Prerequisites",
    cell: ({ prerequisites }) =>
      prerequisites.length === 0 ? (
        <span className="text-muted-foreground">None</span>
      ) : (
        <ul className="flex flex-wrap gap-1">
          {prerequisites.map(({ courseId, courseCode, name }) => (
            <li
              key={courseId}
              title={name}
              className="rounded-full bg-pill px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-pill-foreground"
            >
              {courseCode}
            </li>
          ))}
        </ul>
      ),
  },
  {
    header: "Offered in",
    cell: ({ offeringSeasons }) =>
      offeringSeasons.map((season) => SEASON_LABEL[season]).join(", "),
  },
];

interface RemainingCoursesSectionProps {
  courses: RemainingCourse[];
}

export function RemainingCoursesSection({
  courses,
}: RemainingCoursesSectionProps) {
  return (
    <SectionCard
      title="Remaining courses"
      aside={<CourseCount courses={courses} />}
    >
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No remaining courses. Every course in the plan is completed or in
          progress.
        </p>
      ) : (
        <CourseTable
          caption="Remaining courses with prerequisites and offering season"
          columns={COLUMNS}
          courses={courses}
          getKey={(course) => course.courseId}
        />
      )}
    </SectionCard>
  );
}

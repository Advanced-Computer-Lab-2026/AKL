import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import {
  GRADE_LABEL,
  SEASON_LABEL,
  SITTING_LABEL,
  formatAcademicYear,
} from "../labels";
import type { TranscriptCourse, TranscriptTerm } from "../types";
import { CourseName } from "./CourseName";
import { CourseTable, type CourseColumn } from "./CourseTable";

// Fixed widths so the sittings' separate tables line up.
const COLUMNS: CourseColumn<TranscriptCourse>[] = [
  { header: "Course", cell: (course) => <CourseName {...course} /> },
  {
    header: "Credit hours",
    cell: (course) => course.creditHours,
    isNumeric: true,
    width: "w-32",
  },
  {
    header: "Grade",
    cell: ({ grade, gradePoints }) => (
      <span className="whitespace-nowrap">
        <span className="font-semibold">{GRADE_LABEL[grade]}</span>{" "}
        <span className="text-muted-foreground">
          ({gradePoints.toFixed(1)})
        </span>
      </span>
    ),
    isNumeric: true,
    width: "w-28",
  },
  {
    header: "Result",
    cell: ({ passed }) => (
      <span
        className={cn(
          "rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
          passed
            ? "bg-passed text-passed-foreground"
            : "bg-failed text-failed-foreground",
        )}
      >
        {passed ? "Passed" : "Failed"}
      </span>
    ),
    isNumeric: true,
    width: "w-24",
  },
];

interface TranscriptTermSectionProps {
  term: TranscriptTerm;
  academicYear: string;
}

/** One term (Winter, Spring or Summer), split by exam sitting. */
export function TranscriptTermSection({
  term,
  academicYear,
}: TranscriptTermSectionProps) {
  const title = `${SEASON_LABEL[term.season]} ${formatAcademicYear(academicYear)}`;

  return (
    <SectionCard title={title}>
      <div className="flex flex-col gap-6">
        {term.sittings.map(({ sitting, courses }) => (
          <section key={sitting}>
            <h3 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {SITTING_LABEL[sitting]}
            </h3>
            <CourseTable
              caption={`${title}, ${SITTING_LABEL[sitting]}`}
              columns={COLUMNS}
              courses={courses}
              getKey={(course) => course.courseId}
            />
          </section>
        ))}
      </div>
    </SectionCard>
  );
}

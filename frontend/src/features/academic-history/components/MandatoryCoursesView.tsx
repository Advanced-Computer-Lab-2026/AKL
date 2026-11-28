import { Info } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ResourceContent } from "@/components/ResourceContent";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { useClientPagination } from "@/hooks/useClientPagination";
import { cn } from "@/lib/utils";

import { fetchMandatoryCourses, mandatoryCoursesPath } from "../api";
import {
  GRADE_LABEL,
  SEASON_LABEL,
  SITTING_LABEL,
  STATUS_LABEL,
  formatTerm,
} from "../labels";
import type { CourseAttempt, MandatoryCourse } from "../types";
import { CourseName } from "./CourseName";
import { CourseStatusPill } from "./CourseStatusPill";
import { PrerequisiteList } from "./PrerequisiteList";
import { RemovalCell } from "./RemovalCell";

/** "Winter 2025-2026: Failed (F)" for each attempt, oldest first. */
function AttemptList({ attempts }: { attempts: CourseAttempt[] }) {
  return (
    <ul className="flex flex-col gap-0.5 text-sm">
      {attempts.map((attempt, index) => (
        // Attempts never reorder, so the index is a stable key here.
        <li key={index} className="whitespace-nowrap">
          {formatTerm(attempt.term)}:{" "}
          <span className="font-semibold">{STATUS_LABEL[attempt.status]}</span>
          {attempt.result && (
            <span className="text-muted-foreground">
              {" "}
              ({GRADE_LABEL[attempt.result.grade]} ·{" "}
              {SITTING_LABEL[attempt.result.sitting]})
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const BASE_COLUMNS: readonly DataTableColumn<MandatoryCourse>[] = [
  {
    key: "course",
    header: "Course",
    isRowHeader: true,
    className: "min-w-52",
    cell: (course) => <CourseName {...course} />,
  },
  {
    key: "status",
    header: "Latest result",
    isCardAside: true,
    cell: (course) => <CourseStatusPill status={course.latestStatus} />,
  },
  {
    key: "credits",
    header: "Credit hours",
    cell: (course) => course.creditHours,
  },
  {
    key: "attempts",
    header: "Attempts",
    cell: (course) => <AttemptList attempts={course.attempts} />,
  },
  {
    key: "prerequisites",
    header: "Prerequisites",
    cell: (course) => <PrerequisiteList prerequisites={course.prerequisites} />,
  },
  {
    key: "seasons",
    header: "Offered in",
    cell: (course) =>
      course.offeringSeasons.map((season) => SEASON_LABEL[season]).join(", "),
  },
];

/** The failed and unattended courses, one page at a time. */
function MandatoryTable({
  courses,
  columns,
}: {
  courses: MandatoryCourse[];
  columns: readonly DataTableColumn<MandatoryCourse>[];
}) {
  const { pageItems, meta, setPage, setPageSize } =
    useClientPagination(courses);

  return (
    <>
      <DataTable
        caption="Failed and unattended courses"
        columns={columns}
        rows={pageItems}
        getRowKey={(course) => course.courseId}
        minWidthClass="min-w-[56rem]"
      />
      <div className="px-5 py-4">
        <Pagination
          meta={meta}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </>
  );
}

interface MandatoryCoursesViewProps {
  /** Database id of the advising student */
  studentId: string;
}

/** #61: a student's failed and unattended courses, as mandatory candidates. */
export function MandatoryCoursesView({ studentId }: MandatoryCoursesViewProps) {
  const { state, reload } = useApiResource(
    fetchMandatoryCourses,
    mandatoryCoursesPath(studentId),
  );
  const { user } = useAuth();
  const columnsFor = (advisorId: string | null, gucId: string) => [
    ...BASE_COLUMNS,
    {
      key: "removal",
      // Announced to screen readers; the row action needs no visible heading, as in the other tables.
      header: "Removal",
      isHeaderHidden: true,
      className: "w-56 text-center",
      cell: (course: MandatoryCourse) => (
        <RemovalCell
          studentId={studentId}
          gucId={gucId}
          course={course}
          // Only the assigned advisor may request removals.
          canRequest={user?.id === advisorId}
          onChanged={reload}
        />
      ),
    },
  ];

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading mandatory courses"
    >
      {({ student, mandatoryCourses, totalCreditHours, advisorId }) => (
        <ListPanel
          title="Mandatory Courses"
          isTitleVisible={false}
          className={cn(mandatoryCourses.length === 0 && "flex-1")}
          description={
            // With none, the empty state below says it all.
            mandatoryCourses.length > 0 && (
              <span className="inline-flex items-center gap-2">
                {mandatoryCourses.length}{" "}
                {mandatoryCourses.length === 1 ? "course" : "courses"} ·{" "}
                {totalCreditHours} credit hours
                <Popover>
                  <PopoverTrigger
                    openOnHover
                    aria-label="About mandatory courses"
                    className="rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Info aria-hidden="true" className="size-4" />
                  </PopoverTrigger>
                  <PopoverContent align="start" className="font-normal">
                    Failed and unattended courses are mandatory unless a
                    coordinator approves a removal request for them.
                  </PopoverContent>
                </Popover>
              </span>
            )
          }
        >
          {mandatoryCourses.length > 0 ? (
            <MandatoryTable
              courses={mandatoryCourses}
              columns={columnsFor(advisorId, student.studentId)}
            />
          ) : (
            <ListEmptyState
              size="page"
              message="No mandatory courses for this term."
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMyPlan, type MyPlanTerm } from "../api";
import { termName } from "../planRules";

const hoursLabel = (hours: number) =>
  `${hours} credit ${hours === 1 ? "hour" : "hours"}`;

const COLUMNS: readonly DataTableColumn<MyPlanTerm["courses"][number]>[] = [
  {
    key: "code",
    header: "Course",
    isRowHeader: true,
    className: "w-40 font-semibold whitespace-nowrap",
    cell: ({ courseCode }) => courseCode,
  },
  { key: "name", header: "Name", cell: ({ name }) => name },
  {
    key: "hours",
    header: "Credit hours",
    isCardAside: true,
    className: "w-32 text-right whitespace-nowrap tabular-nums",
    cell: ({ creditHours }) => creditHours,
  },
];

/**
 * Req 114: the advising student's accepted graduation plan, one list per term.
 * Until the coordinator accepts a plan there is nothing to show, and the page
 * says so instead of showing a draft or a plan still awaiting a decision.
 */
export function MyPlanView() {
  const { state, reload } = useApiResource(fetchMyPlan);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading your graduation plan"
    >
      {({ plan }) =>
        plan === null ? (
          <ListPanel title="Your graduation plan">
            <ListEmptyState message="You don't have an accepted graduation plan yet. Your advisor makes it, and it appears here once the coordinator accepts it." />
          </ListPanel>
        ) : (
          <div className="flex flex-col gap-5">
            {plan.terms.length > 0 && (
              <p className="text-base">
                Estimated graduation:{" "}
                <span className="font-heading font-semibold">
                  {termName(plan.terms[plan.terms.length - 1])}
                </span>
              </p>
            )}
            {plan.exitExamCourse && (
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {plan.exitExamCourse.courseCode}
                </span>{" "}
                isn&apos;t in a term: your approved exit exam covers it.
              </p>
            )}
            {plan.terms.map((term) => (
              <ListPanel
                key={`${term.season} ${term.academicYear}`}
                title={termName(term)}
                description={`${term.courses.length} ${term.courses.length === 1 ? "course" : "courses"} · ${hoursLabel(term.hours)}`}
              >
                <DataTable
                  caption={`Courses planned for ${termName(term)}`}
                  columns={COLUMNS}
                  rows={term.courses}
                  getRowKey={(course) => course.courseId}
                  minWidthClass="min-w-[32rem]"
                />
              </ListPanel>
            ))}
          </div>
        )
      }
    </ResourceContent>
  );
}

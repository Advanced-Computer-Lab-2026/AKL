import { GraduationCap } from "lucide-react";
import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMyPlan, type MyAcceptedPlan, type MyPlanTerm } from "../api";
import { termKey, termName } from "../planRules";
import { TermTimeline, type TimelineTerm } from "./TermTimeline";

const hoursLabel = (hours: number) =>
  `${hours} credit ${hours === 1 ? "hour" : "hours"}`;

const courseCount = (count: number) =>
  `${count} ${count === 1 ? "course" : "courses"}`;

const COLUMNS: readonly DataTableColumn<MyPlanTerm["courses"][number]>[] = [
  {
    key: "course",
    header: "Course",
    isRowHeader: true,
    cell: ({ courseCode, name }) => (
      <>
        <span className="block font-semibold tabular-nums">{courseCode}</span>
        <span className="block text-sm text-muted-foreground">{name}</span>
      </>
    ),
  },
  {
    key: "hours",
    header: "Hours",
    isCardAside: true,
    className: "w-24 text-right tabular-nums",
    cell: ({ creditHours }) => creditHours,
  },
];

const noop = () => undefined;

/** The accepted plan laid out like the advisor's: a timeline of terms, and the chosen term's courses. */
function AcceptedPlan({ plan }: { plan: MyAcceptedPlan }) {
  const [selectedKey, setSelectedKey] = React.useState(
    plan.terms[0] ? termKey(plan.terms[0]) : "",
  );
  const term = plan.terms.find((t) => termKey(t) === selectedKey);

  // Every term of the plan is fixed: none can be added, removed or edited.
  const items: TimelineTerm[] = plan.terms.map((t) => ({
    term: {
      season: t.season,
      academicYear: t.academicYear,
      isCurrent: t.isCurrent === true,
    },
    isIncluded: true,
    hours: t.hours,
    count: t.courses.length,
    state: "ok",
    canAddSummer: false,
    isRemovable: false,
    isDelay: false,
  }));

  return (
    <div className="flex flex-col gap-5">
      {plan.terms.length > 0 && (
        <h2 className="font-heading text-xl font-semibold">
          Estimated graduation: {termName(plan.terms[plan.terms.length - 1])}
        </h2>
      )}
      {plan.exitExamCourse && (
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <StatusPill className="tabular-nums">
            {plan.exitExamCourse.courseCode}
          </StatusPill>
          <span>isn&apos;t in a term: your approved exit exam covers it.</span>
        </p>
      )}

      <section
        aria-label="Graduation plan terms"
        className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6"
      >
        <div className="flex flex-col gap-3">
          <TermTimeline
            items={items}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            canEdit={false}
            onAddSummer={noop}
            onRemove={noop}
            nextTerm={null}
            onAddTerm={noop}
          />
          <p className="text-sm text-muted-foreground tabular-nums">
            {courseCount(plan.totalCourses)} · {hoursLabel(plan.totalHours)}{" "}
            planned
          </p>
        </div>

        {term && (
          <div
            role="region"
            aria-label={termName(term)}
            className="flex flex-col gap-4 border-t border-border pt-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-lg font-semibold">
                {termName(term)}
                {term.isCurrent && (
                  <span className="ml-2 align-middle font-sans text-sm font-normal text-muted-foreground">
                    in progress
                  </span>
                )}
              </h3>
              <p className="text-sm text-muted-foreground tabular-nums">
                {courseCount(term.courses.length)} · {hoursLabel(term.hours)}
              </p>
            </div>
            <DataTable
              caption={`Courses planned for ${termName(term)}`}
              columns={COLUMNS}
              rows={term.courses}
              getRowKey={(course) => course.courseId}
              minWidthClass="min-w-[24rem]"
            />
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Req 114: the advising student's accepted graduation plan, laid out like the
 * advisor's but read-only: the terms and their courses are fixed. Until the
 * coordinator accepts a plan there is nothing to show, and the page says so
 * instead of showing a draft or a plan still awaiting a decision.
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
          <ListPanel title="Your graduation plan" className="flex-1">
            <ListEmptyState
              size="page"
              icon={GraduationCap}
              message="You don't have an accepted graduation plan yet. Your advisor makes it, and it appears here once the coordinator accepts it."
            />
          </ListPanel>
        ) : (
          <AcceptedPlan plan={plan} />
        )
      }
    </ResourceContent>
  );
}

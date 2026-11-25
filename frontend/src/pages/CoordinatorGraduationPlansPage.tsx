import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateField } from "@/components/DateField";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { MultiSelectField } from "@/components/MultiSelectField";
import { TransitionLink } from "@/components/TransitionLink";
import { Button } from "@/components/ui/button";
import { getAdvisorOptions } from "@/features/advisor-management";
import { formatMajor } from "@/features/advising-students/labels";
import {
  fetchSubmittedPlans,
  type SubmittedPlanRow,
} from "@/features/graduation-plans/api";
import { PlanStatusPill } from "@/features/graduation-plans/components/PlanStatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { graduationPlanReviewPath } from "@/lib/routes";
import { formatDate as formatDay } from "@/lib/dateTime";

const formatDate = (iso: string | null) => (iso ? formatDay(iso) : "—");

/** The list's columns; what matched the search is highlighted, as in the other lists. */
const columnsFor = (
  search: string,
): readonly DataTableColumn<SubmittedPlanRow>[] => [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: ({ id, student }) =>
      student ? (
        <div className="min-w-0">
          <span
            data-transition-source={id}
            className="inline-block font-semibold whitespace-nowrap"
          >
            <Highlight text={student.fullName} search={search} />
          </span>
          <p className="text-sm text-muted-foreground tabular-nums">
            {student.studentId && (
              <Highlight text={student.studentId} search={search} />
            )}
          </p>
        </div>
      ) : (
        "—"
      ),
  },
  {
    key: "major",
    header: "Major and semester",
    className: "text-sm",
    cell: ({ student }) => (
      <>
        {student?.major ? formatMajor(student.major) : "—"}
        {student?.currentSemester && (
          <span className="block text-muted-foreground">
            Semester {student.currentSemester}
          </span>
        )}
      </>
    ),
  },
  {
    key: "status",
    header: "Status",
    isCardAside: true,
    cell: ({ status }) =>
      status === "REJECTED" ? (
        <PlanStatusPill state="REJECTED" label="Rejected" />
      ) : (
        <PlanStatusPill state={status} />
      ),
  },
  {
    key: "advisor",
    header: "Advisor",
    cell: ({ advisor }) =>
      advisor ? (
        <div className="min-w-0">
          <span>
            <Highlight text={advisor.fullName} search={search} />
          </span>
          <p className="min-w-0 truncate text-sm text-muted-foreground">
            <Highlight text={advisor.email} search={search} />
          </p>
        </div>
      ) : (
        "—"
      ),
  },
  {
    key: "submitted",
    header: "Submitted",
    className: "text-sm whitespace-nowrap tabular-nums",
    cell: ({ submittedAt, status, decidedAt }) => (
      <>
        {formatDate(submittedAt)}
        {status !== "SUBMITTED" && (
          <span className="block text-muted-foreground">
            {status === "ACCEPTED" ? "Accepted" : "Rejected"}{" "}
            {formatDate(decidedAt)}
          </span>
        )}
      </>
    ),
  },
  {
    key: "open",
    header: "Open",
    isHeaderHidden: true,
    className: "text-right text-sm whitespace-nowrap",
    cell: ({ id, student, status }) =>
      student ? (
        <TransitionLink
          to={graduationPlanReviewPath(id)}
          state={{ title: student.fullName }}
          sourceId={id}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {status === "SUBMITTED" ? "Review" : "View details"}
          <span className="sr-only"> {student.fullName}&apos;s plan</span>
        </TransitionLink>
      ) : null,
  },
];

/** The list's filters; [] or "" means any. */
interface PlanFilters {
  status: string[];
  advisor: string[];
  submittedFrom: string;
  submittedTo: string;
}

const NO_FILTERS: PlanFilters = {
  status: [],
  advisor: [],
  submittedFrom: "",
  submittedTo: "",
};

interface PlanListProps {
  /** Every list filter, without page and limit. */
  filters: Record<string, string>;
  /** Shown when nothing matches. */
  emptyMessage: string;
}

/** One page of submitted plans for the given filters; a new filter starts at page 1. */
function PlanList({ filters, emptyMessage }: PlanListProps) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const query = new URLSearchParams({
    ...filters,
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const resource = useApiResource(fetchSubmittedPlans, query);

  return (
    <ResourceContent
      state={resource.state}
      onRetry={resource.reload}
      loadingLabel="Loading graduation plans"
    >
      {({ items: plans, meta }) => (
        <ListPanel
          title="Graduation plan submissions"
          isTitleVisible={false}
          description={`${meta.total} ${meta.total === 1 ? "submission" : "submissions"}`}
          footer={
            meta.total > 0 ? (
              <Pagination
                meta={meta}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        >
          {plans.length === 0 ? (
            <ListEmptyState message={emptyMessage} />
          ) : (
            <DataTable
              caption="Graduation plan submissions"
              columns={columnsFor(filters.q ?? "")}
              rows={plans}
              getRowKey={(plan) => plan.id}
              minWidthClass="min-w-[64rem]"
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}

/**
 * Reqs 110–112: every submission of a graduation plan (awaiting, accepted or
 * rejected), awaiting a decision first. A student can appear more than once.
 * Searchable by student ID or the advisor's name or GUC email, and filtered by
 * status, advisor and submission date. Drafts stay private to their advisor.
 */
export function CoordinatorGraduationPlansPage() {
  // Search and filters live in the URL, so coming back from a plan keeps them.
  const [params, setParams] = useSearchParams();
  const list = (key: string) =>
    params.get(key)?.split(",").filter(Boolean) ?? [];
  const search = params.get("q") ?? "";
  const values: PlanFilters = {
    status: list("status"),
    advisor: list("advisor"),
    submittedFrom: params.get("submittedFrom") ?? "",
    submittedTo: params.get("submittedTo") ?? "",
  };
  const save = (nextSearch: string, next: PlanFilters) => {
    const query = new URLSearchParams();
    if (nextSearch) query.set("q", nextSearch);
    if (next.status.length > 0) query.set("status", next.status.join(","));
    if (next.advisor.length > 0) query.set("advisor", next.advisor.join(","));
    if (next.submittedFrom) query.set("submittedFrom", next.submittedFrom);
    if (next.submittedTo) query.set("submittedTo", next.submittedTo);
    setParams(query, { replace: true });
  };
  const setSearch = (value: string) => save(value, values);
  const setValues = (next: PlanFilters) => save(search, next);
  const advisors = useApiResource(getAdvisorOptions);
  const isBadRange =
    values.submittedFrom !== "" &&
    values.submittedTo !== "" &&
    values.submittedFrom > values.submittedTo;

  // Only the filters in use go to the server.
  const filters: Record<string, string> = {};
  if (search.trim()) filters.q = search.trim();
  if (values.status.length > 0) filters.status = values.status.join(",");
  if (values.advisor.length > 0) filters.advisor = values.advisor.join(",");
  if (values.submittedFrom) filters.submittedFrom = values.submittedFrom;
  if (values.submittedTo) filters.submittedTo = values.submittedTo;

  const activeCount =
    values.status.length +
    values.advisor.length +
    (values.submittedFrom ? 1 : 0) +
    (values.submittedTo ? 1 : 0);

  const change = <K extends keyof PlanFilters>(key: K, value: PlanFilters[K]) =>
    setValues({ ...values, [key]: value });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Graduation Plans"
        description="Graduation plans advisors submitted for their advising students."
      />
      <SearchFilterBar
        searchValue={search}
        onSearch={setSearch}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search plans by student name or ID, or advisor name or email"
        placeholder="Student name or ID, advisor name or email"
        filters={{
          activeCount,
          onClear: () => setValues(NO_FILTERS),
          panel: (
            <div className="grid gap-4 sm:grid-cols-2">
              <MultiSelectField
                id="filter-plan-status"
                label="Status"
                placeholder="All statuses"
                value={values.status}
                onChange={(next) => change("status", next)}
              >
                <option value="SUBMITTED">Published</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
              </MultiSelectField>
              <div className="flex flex-col gap-2">
                <MultiSelectField
                  id="filter-plan-advisor"
                  label="Advisor"
                  placeholder={
                    advisors.state.status === "loading"
                      ? "Loading advisors…"
                      : "All advisors"
                  }
                  value={values.advisor}
                  disabled={advisors.state.status !== "ready"}
                  onChange={(next) => change("advisor", next)}
                >
                  {advisors.state.status === "ready" &&
                    advisors.state.data.map((advisor) => (
                      <option key={advisor.id} value={advisor.id}>
                        {advisor.fullName}
                        {advisor.isRemoved ? " (removed)" : ""}
                      </option>
                    ))}
                </MultiSelectField>
                {advisors.state.status === "error" && (
                  <p className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                    Couldn&apos;t load the advisors.
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={advisors.reload}
                    >
                      Try again
                    </Button>
                  </p>
                )}
              </div>
              <DateField
                id="filter-plan-from"
                label="Submitted from"
                value={values.submittedFrom}
                onChange={(value) => change("submittedFrom", value)}
              />
              <DateField
                id="filter-plan-to"
                label="Submitted to"
                value={values.submittedTo}
                onChange={(value) => change("submittedTo", value)}
                error={
                  isBadRange
                    ? "Pick a date on or after the start date."
                    : undefined
                }
              />
            </div>
          ),
        }}
      />
      {isBadRange ? (
        <Alert variant="info">
          The submission dates are the wrong way round. Pick an end date on or
          after the start date.
        </Alert>
      ) : (
        <PlanList
          // New filters start again at the first page.
          key={JSON.stringify(filters)}
          filters={filters}
          emptyMessage={
            activeCount > 0 || filters.q
              ? "No plans match this search or these filters."
              : "No graduation plans have been submitted yet."
          }
        />
      )}
    </div>
  );
}

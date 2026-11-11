import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

import type {
  ScheduleValidation,
  ValidationCategory,
  ValidationIssue,
} from "../types";

const CATEGORY_LABEL: Record<ValidationCategory, string> = {
  MANDATORY_COURSES: "Missing mandatory courses",
  REQUIRED_SLOTS: "Missing required slots",
  PREREQUISITES: "Prerequisites",
  OFFERINGS: "Unpublished or ineligible offerings",
  CLASHES: "Timetable clashes",
  CAPACITY: "Capacity",
  CREDIT_HOURS: "Credit hours",
  EXTRA_HOURS: "Unresolved approvals and payment choices",
  SLOT_CHANGE_REQUESTS: "Pending slot-change requests",
};

/** Issues in server order (already grouped), split into their categories. */
function groupIssues(issues: ValidationIssue[]) {
  const groups: { category: ValidationCategory; issues: ValidationIssue[] }[] =
    [];
  for (const issue of issues) {
    const last = groups.at(-1);
    if (last?.category === issue.category) last.issues.push(issue);
    else groups.push({ category: issue.category, issues: [issue] });
  }
  return groups;
}

interface ScheduleValidationCardProps {
  /** Loaded by the page, which also gates "Mark ready" on it. */
  state: ResourceState<ScheduleValidation>;
  onRecheck: () => void;
}

/**
 * Every issue that would block processing the student's saved schedule:
 * missing mandatory courses and required slots, prerequisites, unpublished or
 * ineligible offerings, clashes, capacity, credit hours and extra-hours
 * requests. Checks the saved draft, so unsaved edits are not included.
 */
export function ScheduleValidationCard({
  state,
  onRecheck,
}: ScheduleValidationCardProps) {
  return (
    <SectionCard
      title="Validation"
      className="shrink-0"
      aside={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRecheck}
          disabled={state.status === "loading"}
        >
          <RefreshCw aria-hidden /> Check again
        </Button>
      }
    >
      <div aria-live="polite" className="flex flex-col gap-4">
        {state.status === "loading" && (
          <IconLoader label="Checking the schedule" />
        )}
        {state.status === "error" && <Alert>{state.message}</Alert>}
        {state.status === "ready" && (
          <>
            {state.data.hours.limit !== null && (
              <p className="text-sm text-muted-foreground">
                <span className="tabular-nums">
                  {state.data.hours.total} / {state.data.hours.limit}
                </span>{" "}
                credit hours used ({state.data.hours.allowed} allowed
                {state.data.hours.extra > 0 &&
                  ` + ${state.data.hours.extra} approved extra`}
                ).
              </p>
            )}

            {state.data.valid ? (
              <p className="flex items-center gap-2 text-sm font-medium">
                <CircleCheck aria-hidden className="size-4 text-primary" />
                {state.data.workflowStatus === "READY_FOR_STUDENT_REVIEW"
                  ? "No issues: this schedule can be processed."
                  : "No issues: this schedule can be marked ready for student review."}
              </p>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                  <CircleAlert aria-hidden className="size-4" />
                  {state.data.issues.length}{" "}
                  {state.data.issues.length === 1 ? "issue" : "issues"} must
                  be fixed before{" "}
                  {state.data.workflowStatus === "READY_FOR_STUDENT_REVIEW"
                    ? "processing"
                    : "marking it ready for student review"}
                  .
                </p>
                <div className="flex flex-col gap-4">
                  {groupIssues(state.data.issues).map(
                    ({ category, issues }) => (
                      <section key={category} aria-label={CATEGORY_LABEL[category]}>
                        <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          {CATEGORY_LABEL[category]} ({issues.length})
                        </h3>
                        <ul className="flex flex-col gap-1.5">
                          {issues.map((issue, index) => (
                            <li
                              key={`${issue.code}-${index}`}
                              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                            >
                              {issue.message}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ),
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </SectionCard>
  );
}

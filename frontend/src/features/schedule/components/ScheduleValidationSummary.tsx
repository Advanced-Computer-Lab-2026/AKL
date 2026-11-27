import * as React from "react";
import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";

import { Alert } from "@/components/Alert";
import { BachelorMissingCourses } from "@/components/BachelorMissingCourses";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

import type {
  ScheduleValidation,
  ValidationCategory,
  ValidationIssue,
} from "../types";

/** The status line's id, so a blocked "Mark ready" or "Process" button can point at the reason. */
export const VALIDATION_STATUS_ID = "schedule-validation-status";

/** Issues shown before "Show all", so a long list doesn't stretch the schedule card. */
const COLLAPSED_ISSUE_COUNT = 3;

const CATEGORY_LABEL: Record<ValidationCategory, string> = {
  MANDATORY_COURSES: "Missing mandatory courses",
  REQUIRED_SLOTS: "Missing required slots",
  PREREQUISITES: "Prerequisites",
  OFFERINGS: "Unpublished or ineligible offerings",
  CLASHES: "Timetable clashes",
  CAPACITY: "Capacity",
  CREDIT_HOURS: "Credit hours",
  BACHELOR_PROJECT: "Bachelor project",
  EXTRA_HOURS: "Unresolved approvals and payment choices",
  SLOT_CHANGE_REQUESTS: "Pending slot-change requests",
};

const PREREQUISITES_UNMET_PATTERN = /^(.+?): needs (.+) passed first\.$/;
const BACHELOR_NOT_ELIGIBLE_PATTERN =
  /^The student is no longer eligible for the bachelor project\.\s+(.+?)\s+Fix that, or remove the project\.$/;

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

function parseMissingPrerequisites(issue: ValidationIssue) {
  if (issue.code !== "PREREQUISITES_UNMET") return null;
  const match = PREREQUISITES_UNMET_PATTERN.exec(issue.message);
  if (!match) return null;
  const [, courseCode, rawPrerequisites] = match;
  const prerequisites = rawPrerequisites
    .split(",")
    .map((code) => code.trim())
    .filter((code) => Boolean(code) && code !== "a prerequisite");
  if (prerequisites.length === 0) return null;
  return { courseCode, prerequisites };
}

function parseBachelorReasons(issue: ValidationIssue): string[] | null {
  if (issue.code !== "BACHELOR_NOT_ELIGIBLE") return null;
  const match = BACHELOR_NOT_ELIGIBLE_PATTERN.exec(issue.message);
  if (!match) return null;
  const reasons = match[1]
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return reasons.length > 0 ? reasons : null;
}

/** One issue as a plain line in the error colour; some get their courses as pills. */
function IssueItem({ issue }: { issue: ValidationIssue }) {
  const missingPrereqs = parseMissingPrerequisites(issue);
  if (missingPrereqs) {
    return (
      <li className="flex flex-wrap items-center gap-1.5 text-sm text-destructive">
        <span>
          <span className="font-semibold tabular-nums">
            {missingPrereqs.courseCode}
          </span>
          : needs
        </span>
        {missingPrereqs.prerequisites.map((code) => (
          <StatusPill key={code} className="tabular-nums">
            {code}
          </StatusPill>
        ))}
        <span>passed first.</span>
      </li>
    );
  }
  const bachelorReasons = parseBachelorReasons(issue);
  if (bachelorReasons) {
    return (
      <li className="flex flex-col gap-2 text-sm">
        <p className="text-destructive">
          The student is no longer eligible for the bachelor project. Fix that,
          or remove the project.
        </p>
        <BachelorMissingCourses
          eligibility={{
            isEligible: false,
            summary: "",
            reasons: bachelorReasons,
          }}
        />
      </li>
    );
  }
  if (issue.steps?.length) {
    return (
      <li className="text-sm text-destructive">
        <p>{issue.message}</p>
        <p className="mt-1.5 font-semibold">Next steps</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {issue.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </li>
    );
  }
  return <li className="text-sm text-destructive">{issue.message}</li>;
}

function IssueGroup({
  category,
  issues,
  total,
  showHeading,
}: {
  category: ValidationCategory;
  issues: ValidationIssue[];
  /** All the issues of this category, including ones hidden until "Show all". */
  total: number;
  showHeading: boolean;
}) {
  const heading = showHeading && (
    <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {CATEGORY_LABEL[category]} ({total})
    </h3>
  );
  // Missing mandatory courses read best as one line of course pills.
  if (
    category === "MANDATORY_COURSES" &&
    issues.every((issue) => Boolean(issue.course))
  ) {
    return (
      <section aria-label={CATEGORY_LABEL[category]}>
        {heading}
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-destructive">
          <span>
            {issues.length === 1
              ? "Failed or unattended mandatory course not in the schedule:"
              : "Failed or unattended mandatory courses not in the schedule:"}
          </span>
          {issues.map((issue, index) => (
            <StatusPill
              key={`${issue.code}-${issue.course}-${index}`}
              className="tabular-nums"
            >
              {issue.course}
            </StatusPill>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section aria-label={CATEGORY_LABEL[category]}>
      {heading}
      <ul className="flex flex-col gap-1">
        {issues.map((issue, index) => (
          <IssueItem key={`${issue.code}-${index}`} issue={issue} />
        ))}
      </ul>
    </section>
  );
}

interface ScheduleValidationSummaryProps {
  /** Loaded by the page, which also gates "Mark ready" and "Process" on it. */
  state: ResourceState<ScheduleValidation>;
  onRecheck: () => void;
  /** The next step (mark ready / process), shown at the end of the status line. */
  action?: React.ReactNode;
}

/**
 * The footer of the schedule card: whether the saved schedule can move on, the
 * issues that block it (missing mandatory courses and required slots,
 * prerequisites, unpublished or ineligible offerings, clashes, capacity, credit
 * hours, extra-hours approvals and pending slot-change requests), and the next
 * step. Checks the saved draft, so unsaved edits are not included.
 */
export function ScheduleValidationSummary({
  state,
  onRecheck,
  action,
}: ScheduleValidationSummaryProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const data = state.status === "ready" ? state.data : null;
  const isProcessing = data?.workflowStatus === "READY_FOR_STUDENT_REVIEW";
  const issues = data?.issues ?? [];
  const hiddenCount = isExpanded
    ? 0
    : Math.max(0, issues.length - COLLAPSED_ISSUE_COUNT);
  const visibleGroups = groupIssues(
    hiddenCount > 0 ? issues.slice(0, COLLAPSED_ISSUE_COUNT) : issues,
  );
  const allGroups = groupIssues(issues);
  // Headings only help when the issues span more than one kind.
  const showHeadings = allGroups.length > 1;
  const totalOf = (category: ValidationCategory) =>
    issues.filter((issue) => issue.category === category).length;

  let status: React.ReactNode;
  if (state.status === "loading") {
    status = (
      <span className="text-muted-foreground">Checking the schedule…</span>
    );
  } else if (state.status === "error") {
    status = (
      <span className="text-muted-foreground">
        The schedule couldn't be checked.
      </span>
    );
  } else if (data?.valid) {
    status = (
      <>
        <CircleCheck aria-hidden className="size-4 shrink-0 text-primary" />
        {isProcessing
          ? "No issues. Ready to process."
          : "No issues. Ready to mark for student review."}
      </>
    );
  } else {
    status = (
      <span className="flex items-center gap-2 text-destructive">
        <CircleAlert aria-hidden className="size-4 shrink-0" />
        {issues.length} {issues.length === 1 ? "issue" : "issues"} to fix before{" "}
        {isProcessing ? "processing" : "marking ready"}
      </span>
    );
  }

  return (
    <div
      aria-label="Validation"
      className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <p
            id={VALIDATION_STATUS_ID}
            aria-live="polite"
            className="flex items-center gap-2 text-sm font-medium"
          >
            {status}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onRecheck}
            disabled={state.status === "loading"}
            aria-label="Check again"
            title="Check again"
          >
            <RefreshCw aria-hidden />
          </Button>
        </div>
        {action}
      </div>

      {state.status === "error" && <Alert>{state.message}</Alert>}

      {issues.length > 0 && (
        <div className="flex flex-col gap-3">
          {visibleGroups.map(({ category, issues: groupIssuesList }, index) => (
            <IssueGroup
              key={`${category}-${index}`}
              category={category}
              issues={groupIssuesList}
              total={totalOf(category)}
              showHeading={showHeadings}
            />
          ))}
          {issues.length > COLLAPSED_ISSUE_COUNT && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="self-start px-0"
              onClick={() => setIsExpanded((current) => !current)}
              aria-expanded={isExpanded}
            >
              {isExpanded ? "Show fewer" : `Show all ${issues.length}`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

import type * as React from "react";
import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";

import { Alert } from "@/components/Alert";
import { BachelorMissingCourses } from "@/components/BachelorMissingCourses";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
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

interface ScheduleValidationCardProps {
  /** Loaded by the page, which also gates "Mark ready" on it. */
  state: ResourceState<ScheduleValidation>;
  onRecheck: () => void;
  /** The next step (mark ready / process), shown in the same card below the checks. */
  footer?: React.ReactNode;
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
  footer,
}: ScheduleValidationCardProps) {
  return (
    <SectionCard
      title={footer ? "Validation and release" : "Validation"}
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
                  {state.data.issues.length === 1 ? "issue" : "issues"} must be
                  fixed before{" "}
                  {state.data.workflowStatus === "READY_FOR_STUDENT_REVIEW"
                    ? "processing"
                    : "marking it ready for student review"}
                  .
                </p>
                <div className="flex flex-col gap-4">
                  {groupIssues(state.data.issues).map(
                    ({ category, issues }) => (
                      <section
                        key={category}
                        aria-label={CATEGORY_LABEL[category]}
                      >
                        <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          {CATEGORY_LABEL[category]} ({issues.length})
                        </h3>
                        {category === "MANDATORY_COURSES" &&
                        issues.every((issue) => Boolean(issue.course)) ? (
                          <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-card px-3 py-2.5">
                            <p className="text-sm text-destructive">
                              {issues.length === 1
                                ? "Failed or unattended mandatory course not in the schedule:"
                                : "Failed or unattended mandatory courses not in the schedule:"}
                            </p>
                            <ul
                              aria-label="Missing mandatory courses"
                              className="flex flex-wrap gap-1.5"
                            >
                              {issues.map((issue, index) => (
                                <li
                                  key={`${issue.code}-${issue.course}-${index}`}
                                >
                                  <StatusPill className="tabular-nums">
                                    {issue.course}
                                  </StatusPill>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <ul className="flex flex-col gap-1.5">
                            {issues.map((issue, index) => {
                              const missingPrereqs =
                                parseMissingPrerequisites(issue);
                              if (missingPrereqs) {
                                return (
                                  <li
                                    key={`${issue.code}-${index}`}
                                    className="flex flex-wrap items-center gap-1.5 rounded-lg border border-destructive/40 bg-card px-3 py-2 text-sm text-destructive"
                                  >
                                    <span>
                                      <span className="font-semibold tabular-nums">
                                        {missingPrereqs.courseCode}
                                      </span>
                                      : needs
                                    </span>
                                    {missingPrereqs.prerequisites.map(
                                      (code) => (
                                        <StatusPill
                                          key={code}
                                          className="tabular-nums"
                                        >
                                          {code}
                                        </StatusPill>
                                      ),
                                    )}
                                    <span>passed first.</span>
                                  </li>
                                );
                              }
                              const bachelorReasons =
                                parseBachelorReasons(issue);
                              if (bachelorReasons) {
                                return (
                                  <li
                                    key={`${issue.code}-${index}`}
                                    className="flex flex-col gap-2.5 rounded-lg border border-destructive/40 bg-card px-3 py-2.5 text-sm"
                                  >
                                    <p className="text-destructive">
                                      The student is no longer eligible for the
                                      bachelor project. Fix that, or remove the
                                      project.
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
                              return (
                                <li
                                  key={`${issue.code}-${index}`}
                                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                                >
                                  {issue.message}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    ),
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
      {footer && (
        <div className="mt-5 border-t border-border pt-4">{footer}</div>
      )}
    </SectionCard>
  );
}

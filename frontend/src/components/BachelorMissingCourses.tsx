import * as React from "react";

import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

export interface BachelorCourseItem {
  code: string;
  name: string;
}

export interface BachelorEnglishItem {
  code: string;
  name: string | null;
  isComplete: boolean;
  isMissingFromCatalogue?: boolean;
}

export interface BachelorEligibilityData {
  isEligible: boolean;
  summary: string;
  reasons: string[];
  english?: BachelorEnglishItem[];
  failedCourses?: BachelorCourseItem[];
  notCompletedCourses?: BachelorCourseItem[];
  maxFailedAllowed?: number;
}

interface CourseTagGroup {
  id: string;
  label: string;
  codes: string[];
  /** Hides the "(n)" count after the label, when the label already says it. */
  hideCount?: boolean;
}

interface BachelorMissingCoursesProps {
  eligibility: BachelorEligibilityData;
  /** Also display failed courses when they are within the allowed limit. */
  showAllowedFailed?: boolean;
  /** Tighter spacing and shorter labels, for a narrow card. */
  compact?: boolean;
}

const COLON_COURSE_LIST = /^([^:]+):\s*([A-Z0-9,\s-]+)\.$/;
const ABSENT_CATALOGUE_LIST =
  /^([A-Z0-9,\s-]+?)\s+(?:is|are) not in the catalogue for this major/i;

function splitCodes(raw: string): string[] {
  return raw
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);
}

function buildGroupsFromArrays(
  eligibility: BachelorEligibilityData,
  showAllowedFailed: boolean,
  compact: boolean,
): CourseTagGroup[] {
  const groups: CourseTagGroup[] = [];
  const english = eligibility.english ?? [];
  const notCompleted = eligibility.notCompletedCourses ?? [];
  const failed = eligibility.failedCourses ?? [];
  const maxFailed = eligibility.maxFailedAllowed ?? 2;

  const incompleteEnglish = english
    .filter((course) => !course.isComplete && !course.isMissingFromCatalogue)
    .map((course) => course.code);
  if (incompleteEnglish.length > 0) {
    groups.push({
      id: "incomplete-english",
      label: "English not complete",
      codes: incompleteEnglish,
    });
  }

  const absentEnglish = english
    .filter((course) => course.isMissingFromCatalogue)
    .map((course) => course.code);
  if (absentEnglish.length > 0) {
    groups.push({
      id: "absent-english",
      label: "Not in the catalogue for this major",
      codes: absentEnglish,
    });
  }

  if (notCompleted.length > 0) {
    groups.push({
      id: "not-completed",
      label: "Not completed from semesters 1–6",
      codes: notCompleted.map((course) => course.code),
    });
  }

  if (failed.length > maxFailed) {
    groups.push({
      id: "failed-over-limit",
      label: `${failed.length} failed ${failed.length === 1 ? "course" : "courses"} from semesters 1–6 (at most ${maxFailed} allowed)`,
      codes: failed.map((course) => course.code),
    });
  } else if (showAllowedFailed && failed.length > 0) {
    groups.push({
      id: "failed-within-limit",
      // Compact: one line in a narrow card; the count is already in the label.
      label: compact
        ? `Failed (${failed.length} of ${maxFailed} allowed)`
        : `Failed from semesters 1–6 (${failed.length} of ${maxFailed} allowed)`,
      codes: failed.map((course) => course.code),
      hideCount: compact,
    });
  }

  return groups;
}

/** Courses shown before "+n more" in a compact group: two rows of four in a narrow card. */
const COMPACT_VISIBLE_COUNT = 7;
/** A compact group this small sits on one line with its label. */
const COMPACT_INLINE_MAX = 2;
const COMPACT_PILL = "px-2 py-0.5 tabular-nums";

/** A course group for a narrow card: smaller pills, long lists cut to two rows, short ones inline. */
function CompactCourseGroup({ group }: { group: CourseTagGroup }) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const label = (
    <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {group.label}
      {!group.hideCount && ` (${group.codes.length})`}
    </span>
  );

  if (group.codes.length <= COMPACT_INLINE_MAX) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        {label}
        <ul aria-label={group.label} className="contents">
          {group.codes.map((code) => (
            <li key={code} className="flex">
              <StatusPill className={COMPACT_PILL}>{code}</StatusPill>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // Cut only when it saves more than the "+n more" pill itself takes.
  const isLong = group.codes.length > COMPACT_VISIBLE_COUNT + 1;
  const isCut = isLong && !isExpanded;
  const visible = isCut
    ? group.codes.slice(0, COMPACT_VISIBLE_COUNT)
    : group.codes;
  const hiddenCount = group.codes.length - visible.length;

  return (
    <div className="flex flex-col gap-1">
      {label}
      <ul aria-label={group.label} className="flex flex-wrap gap-1">
        {visible.map((code) => (
          <li key={code} className="flex">
            <StatusPill className={COMPACT_PILL}>{code}</StatusPill>
          </li>
        ))}
        {isLong && (
          <li className="flex">
            <button
              type="button"
              onClick={() => setIsExpanded((current) => !current)}
              aria-expanded={isExpanded}
              className="inline-flex cursor-pointer rounded-full border border-border px-2 py-px text-xs font-semibold text-muted-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {isExpanded ? "Show fewer" : `+${hiddenCount} more`}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

/**
 * Displays missing or failed courses affecting bachelor-project eligibility as
 * theme-consistent course code tags instead of plain comma-separated text.
 */
export function BachelorMissingCourses({
  eligibility,
  showAllowedFailed = false,
  compact = false,
}: BachelorMissingCoursesProps) {
  const groups = buildGroupsFromArrays(eligibility, showAllowedFailed, compact);

  if (groups.length > 0) {
    return (
      <div className={cn("flex flex-col", compact ? "gap-2" : "gap-3")}>
        {groups.map((group) =>
          compact ? (
            <CompactCourseGroup key={group.id} group={group} />
          ) : (
            <div key={group.id} className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {group.label}
                {!group.hideCount && ` (${group.codes.length})`}
              </p>
              <ul aria-label={group.label} className="flex flex-wrap gap-1.5">
                {group.codes.map((code) => (
                  <li key={code}>
                    <StatusPill className="tabular-nums">{code}</StatusPill>
                  </li>
                ))}
              </ul>
            </div>
          ),
        )}
      </div>
    );
  }

  if (eligibility.isEligible || eligibility.reasons.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {eligibility.reasons.map((reason) => {
        const colonMatch = COLON_COURSE_LIST.exec(reason);
        if (colonMatch) {
          const [, label, rawCodes] = colonMatch;
          const codes = splitCodes(rawCodes);
          return (
            <div key={reason} className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {label} ({codes.length})
              </p>
              <ul aria-label={label} className="flex flex-wrap gap-1.5">
                {codes.map((code) => (
                  <li key={code}>
                    <StatusPill className="tabular-nums">{code}</StatusPill>
                  </li>
                ))}
              </ul>
            </div>
          );
        }

        const absentMatch = ABSENT_CATALOGUE_LIST.exec(reason);
        if (absentMatch) {
          const codes = splitCodes(absentMatch[1]);
          const label = "Not in the catalogue for this major";
          return (
            <div key={reason} className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {label} ({codes.length})
              </p>
              <ul aria-label={label} className="flex flex-wrap gap-1.5">
                {codes.map((code) => (
                  <li key={code}>
                    <StatusPill className="tabular-nums">{code}</StatusPill>
                  </li>
                ))}
              </ul>
            </div>
          );
        }

        return (
          <p key={reason} className="text-sm">
            {reason}
          </p>
        );
      })}
    </div>
  );
}

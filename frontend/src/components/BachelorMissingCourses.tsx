import { StatusPill } from "@/components/StatusPill";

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
}

interface BachelorMissingCoursesProps {
  eligibility: BachelorEligibilityData;
  /** Also display failed courses when they are within the allowed limit. */
  showAllowedFailed?: boolean;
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
      label: `Failed from semesters 1–6 (${failed.length} of ${maxFailed} allowed)`,
      codes: failed.map((course) => course.code),
    });
  }

  return groups;
}

/**
 * Displays missing or failed courses affecting bachelor-project eligibility as
 * theme-consistent course code tags instead of plain comma-separated text.
 */
export function BachelorMissingCourses({
  eligibility,
  showAllowedFailed = false,
}: BachelorMissingCoursesProps) {
  const groups = buildGroupsFromArrays(eligibility, showAllowedFailed);

  if (groups.length > 0) {
    return (
      <div className="flex flex-col gap-3">
        {groups.map((group) => (
          <div key={group.id} className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {group.label} ({group.codes.length})
            </p>
            <ul aria-label={group.label} className="flex flex-wrap gap-1.5">
              {group.codes.map((code) => (
                <li key={code}>
                  <StatusPill className="tabular-nums">{code}</StatusPill>
                </li>
              ))}
            </ul>
          </div>
        ))}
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

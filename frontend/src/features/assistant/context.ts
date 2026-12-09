import { matchPath } from "react-router";

const ROUTE_CONTEXT_PATTERNS = [
  "/advisor/students/:studentId/*",
  "/advisor/students/:studentId",
  "/advisor/graduation-plans/:studentId",
  "/coordinator/students/:studentId/*",
  "/coordinator/students/:studentId",
  "/admin/students/:studentId/*",
  "/admin/students/:studentId",
  "/advisor/slot-changes/:requestId",
  "/coordinator/slot-changes/:requestId",
  "/coordinator/graduation-plans/:submissionId",
  "/admin/courses/:courseId",
  "/admin/terms/:termId",
  "/admin/offerings/:offeringId",
  "/coordinator/group-schedules/:groupId",
  "/coordinator/schedule-templates/:templateId",
] as const;

const TRACKED_PARAM_KEYS = [
  "studentId",
  "requestId",
  "submissionId",
  "courseId",
  "termId",
  "offeringId",
  "groupId",
  "templateId",
] as const;

export type AssistantRouteContext = Partial<
  Record<(typeof TRACKED_PARAM_KEYS)[number], string>
>;

/**
 * Extracts active entity identifiers (e.g. `studentId`, `requestId`, `submissionId`)
 * from the current URL pathname and optional React Router params so No'ta knows
 * which student or record the user is currently viewing.
 */
export function extractAssistantRouteContext(
  pathname: string,
  routeParams: Record<string, string | undefined> = {},
): AssistantRouteContext {
  const extracted: AssistantRouteContext = {};

  for (const key of TRACKED_PARAM_KEYS) {
    const val = routeParams[key]?.trim();
    if (val) extracted[key] = val;
  }

  for (const pattern of ROUTE_CONTEXT_PATTERNS) {
    const match = matchPath(pattern, pathname);
    if (!match) continue;
    for (const key of TRACKED_PARAM_KEYS) {
      const val = match.params[key]?.trim();
      if (val && !extracted[key]) {
        extracted[key] = val;
      }
    }
  }

  return extracted;
}

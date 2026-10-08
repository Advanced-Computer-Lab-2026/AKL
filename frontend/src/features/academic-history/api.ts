import { apiRequest } from "@/lib/api";

import type { AcademicHistory } from "./types";

/** Whose history to load: the logged-in student, or a student picked by staff. */
export type HistoryTarget =
  { kind: "self" } | { kind: "student"; studentId: string };

/**
 * GET /api/students/me/academic-history (advising students, own history)
 * GET /api/students/:studentId/academic-history (advisors and coordinators)
 */
export function fetchAcademicHistory(
  target: HistoryTarget,
  token: string | null,
) {
  const path =
    target.kind === "self"
      ? "/students/me/academic-history"
      : `/students/${encodeURIComponent(target.studentId)}/academic-history`;

  return apiRequest<AcademicHistory>(path, { token });
}

import { apiRequest } from "@/lib/api";

import type { AdvisingSummary } from "./types";

/** An advising student's credit-hour allowance and bachelor-project eligibility (Req 59). */
export function fetchAdvisingSummary(token: string, studentId: string) {
  return apiRequest<AdvisingSummary>(
    `/students/${encodeURIComponent(studentId)}/advising-summary`,
    { token },
  );
}

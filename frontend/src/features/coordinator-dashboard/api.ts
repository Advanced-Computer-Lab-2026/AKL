import { apiRequest } from "@/lib/api";

import type {
  PendingWorkDashboardData,
  PendingWorkFilters,
  PendingWorkMeta,
} from "./types";

export interface PendingWorkDashboardApiResponse
  extends PendingWorkDashboardData {
  meta: PendingWorkMeta;
}

export function fetchPendingWorkDashboard(
  token: string,
  filters: PendingWorkFilters = {},
): Promise<PendingWorkDashboardApiResponse> {
  const params = new URLSearchParams();

  if (filters.studentType && filters.studentType.length > 0) {
    params.set("studentType", filters.studentType.join(","));
  }
  if (filters.workflowStatus && filters.workflowStatus.length > 0) {
    params.set("workflowStatus", filters.workflowStatus.join(","));
  }
  if (filters.blockingBy && filters.blockingBy.length > 0) {
    params.set("blockingBy", filters.blockingBy.join(","));
  }
  if (filters.requestType && filters.requestType.length > 0) {
    params.set("requestType", filters.requestType.join(","));
  }
  if (filters.advisorId && filters.advisorId.length > 0) {
    params.set("advisorId", filters.advisorId.join(","));
  }
  if (filters.onlyPendingWork !== undefined) {
    params.set("onlyPendingWork", String(filters.onlyPendingWork));
  }
  if (filters.q) params.set("q", filters.q);
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.sortOrder) params.set("sortOrder", filters.sortOrder);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));

  const query = params.toString();
  const path = `/students/pending-work-dashboard${query ? `?${query}` : ""}`;

  return apiRequest<PendingWorkDashboardApiResponse>(path, { token });
}

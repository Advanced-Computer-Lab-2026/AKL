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

  if (filters.studentType) params.set("studentType", filters.studentType);
  if (filters.workflowStatus) params.set("workflowStatus", filters.workflowStatus);
  if (filters.blockingBy) params.set("blockingBy", filters.blockingBy);
  if (filters.requestType) params.set("requestType", filters.requestType);
  if (filters.advisorId) params.set("advisorId", filters.advisorId);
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

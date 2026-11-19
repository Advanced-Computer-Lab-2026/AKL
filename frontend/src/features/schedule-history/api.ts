import type { Role } from "@/lib/auth-types";
import { apiDownload, apiRequestPage } from "@/lib/api";

export type ScheduleHistoryAction = "PROCESSED" | "REOPENED";

export interface ScheduleHistoryRow {
  id: string;
  student: {
    id: string;
    studentId: string | null;
    fullName: string;
  };
  action: ScheduleHistoryAction;
  scheduleVersion: number;
  staff: {
    fullName: string;
    email: string;
    role: Role;
  };
  createdAt: string;
  reason: string | null;
}

export function fetchScheduleHistory(token: string, query: string) {
  return apiRequestPage<ScheduleHistoryRow>(`/schedules/history${query}`, {
    token,
  });
}

export function downloadScheduleHistoryPdf(
  token: string | null,
  query: string,
) {
  return apiDownload(`/schedules/history/export${query}`, { token });
}

export function downloadScheduleHistoryCsv(
  token: string | null,
  query: string,
) {
  return apiDownload(`/schedules/history/export/csv${query}`, { token });
}

import { apiDownload, apiRequestPage } from "@/lib/api";

import type {
  SettlementOption,
  SettlementStatus,
} from "@/features/extra-hours/types";

export interface ExtraHoursFinancialRecord {
  id: string;
  student: {
    fullName: string;
    studentId: string | null;
  } | null;
  request: {
    id: string;
    requestedHours: number;
    courseCodes: string[];
  } | null;
  amountCents: number;
  settlementOption: SettlementOption;
  reference: string;
  date: string;
  status: SettlementStatus;
}

export function fetchExtraHoursFinancialRecords(token: string, query: string) {
  return apiRequestPage<ExtraHoursFinancialRecord>(
    `/extra-hours/financial-records?${query}`,
    { token },
  );
}

export function downloadExtraHoursFinancialRecords(
  token: string | null,
  query: string,
  format: "csv" | "pdf",
) {
  const exportPath =
    format === "pdf"
      ? "/extra-hours/financial-records/export/pdf"
      : "/extra-hours/financial-records/export";
  return apiDownload(`${exportPath}${query}`, { token });
}

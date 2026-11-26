import { apiRequest, apiRequestPage, apiDownload } from "@/lib/api";
import type {
  HoursRequest,
  Detail,
  ExtraHoursRequestRow,
  Options,
  Settlement,
  StudentMatch,
} from "./types";
/** Advising students whose name, email or student ID contains `query` (at most 10). */
export const searchStudents = (token: string | null, query: string) =>
  apiRequest<StudentMatch[]>(
    `/extra-hours/students?q=${encodeURIComponent(query)}`,
    { token },
  );
export const listRequests = (token: string | null, query: string) =>
  apiRequestPage<HoursRequest>(`/extra-hours?${query}`, { token });
export const getDetail = (token: string | null, id: string) =>
  apiRequest<Detail>(`/extra-hours/${id}`, { token });
export const getOptions = (token: string | null, student: string) =>
  apiRequest<Options>(`/extra-hours/students/${student}/options`, { token });
/** The offerings the student is eligible for, from the schedule's course eligibility. */
export const fetchEligibleOfferings = async (
  token: string,
  student: string,
) => {
  const { offerings } = await apiRequest<{
    offerings: { offering: string; eligible: boolean }[];
  }>(`/students/${encodeURIComponent(student)}/course-eligibility`, { token });
  return new Set(
    offerings.filter((item) => item.eligible).map((item) => item.offering),
  );
};
/** GET /extra-hours?page=…&limit=…: newest first, people populated (#84). */
export const fetchExtraHoursRequests = (token: string, query: string) =>
  apiRequestPage<ExtraHoursRequestRow>(`/extra-hours?${query}`, { token });
/** POST /extra-hours/:id/decision: the coordinator's decision, with a required note (#87). */
export const decideExtraHoursRequest = (
  token: string,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  note: string,
) =>
  apiRequest<HoursRequest>(
    `/extra-hours/${encodeURIComponent(requestId)}/decision`,
    { token, method: "POST", body: { decision, note } },
  );
/** POST /extra-hours/:id/reversal: refunds or cancels an eligible cancelled charge. */
export const reverseCancelledExtraHoursRequest = (
  token: string,
  requestId: string,
  note: string,
) =>
  apiRequest<Settlement>(
    `/extra-hours/${encodeURIComponent(requestId)}/reversal`,
    { token, method: "POST", body: { note } },
  );
/** POST /extra-hours/:id/cancel: coordinator cancels an approved request. */
export const cancelExtraHoursRequest = (
  token: string,
  requestId: string,
  note: string,
) =>
  apiRequest<HoursRequest>(
    `/extra-hours/${encodeURIComponent(requestId)}/cancel`,
    { token, method: "POST", body: { note } },
  );
/**
 * POST /extra-hours/:id/settle: the student pays from the wallet or defers to
 * the next installment (#91, #92). Either one activates the hours and courses.
 */
export const settleExtraHoursRequest = (
  token: string,
  requestId: string,
  method: "WALLET" | "INSTALLMENT",
) =>
  apiRequest<unknown>(`/extra-hours/${encodeURIComponent(requestId)}/settle`, {
    token,
    method: "POST",
    body: { method },
  });
/** GET /extra-hours/:id/receipt: the paid receipt or deferred confirmation PDF (#94). */
export const downloadSettlementPdf = (token: string, requestId: string) =>
  apiDownload(`/extra-hours/${encodeURIComponent(requestId)}/receipt`, {
    token,
  });
/** POST /extra-hours/:id/withdraw: the requesting advisor withdraws a pending request (#96). */
export const withdrawExtraHoursRequest = (token: string, requestId: string) =>
  apiRequest<HoursRequest>(
    `/extra-hours/${encodeURIComponent(requestId)}/withdraw`,
    { token, method: "POST" },
  );
/** One of the student's requests, with its payment or deferred charge if any. */
export interface MyRequestRecord {
  request: ExtraHoursRequestRow;
  /** Null until it is paid or deferred, and for a failed card payment. */
  settlement: Settlement | null;
  attempts: Detail["attempts"];
}

/**
 * #88, #97: the signed-in student's extra-hours requests, newest first (the
 * server never shows a student pending or withdrawn ones), each with its
 * payment or deferred charge. There is no settlements list, so the settled
 * ones' details are loaded too; a student has only a few.
 */
export async function fetchMyExtraHours(
  token: string,
): Promise<MyRequestRecord[]> {
  const { items } = await apiRequestPage<ExtraHoursRequestRow>(
    "/extra-hours?page=1&limit=100",
    { token },
  );
  return Promise.all(
    items.map(async (request) => {
      const detail = await getDetail(token, request._id);
      return {
        request: {
          ...request,
          ...detail.request,
          student: request.student,
          requestedBy: request.requestedBy,
          decisionBy: request.decisionBy,
        },
        settlement: detail.settlement,
        attempts: detail.attempts,
      };
    }),
  );
}
/** GET /students/me/wallet: the balance a wallet payment draws from ("7600.00"). */
export const fetchMyWalletBalance = (token: string) =>
  apiRequest<{ balance: string; currency: string }>("/students/me/wallet", {
    token,
  });
/** POST /extra-hours: an advisor's extra-hours request (#83). */
export interface NewExtraHoursRequest {
  studentId: string;
  termId: string;
  entries: { offering: string }[];
  /** Must equal the selected courses' hours; the server checks. */
  requestedHours: number;
  note?: string;
}
export const submitExtraHoursRequest = (
  token: string,
  body: NewExtraHoursRequest,
) => apiRequest<HoursRequest>("/extra-hours", { token, method: "POST", body });
export const act = <T = unknown>(
  token: string | null,
  path: string,
  body?: unknown,
  method: "POST" | "PUT" = "POST",
) => apiRequest<T>(`/extra-hours${path}`, { token, method, body });
export async function downloadReceipt(token: string | null, id: string) {
  const { blob, fileName } = await apiDownload(`/extra-hours/${id}/receipt`, {
    token,
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "extra-hours.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Hosted checkout stays on Stripe; card details never pass through this API. */
export const startCardCheckout = (token: string, requestId: string) =>
  apiRequest<{ checkoutUrl: string }>(
    `/extra-hours/${encodeURIComponent(requestId)}/checkout`,
    { token, method: "POST" },
  );
export const updateCardAttempt = (
  token: string,
  attemptId: string,
  cancel = false,
) =>
  apiRequest<{ status: string }>(
    `/extra-hours/attempts/${encodeURIComponent(attemptId)}/${cancel ? "cancel" : "refresh"}`,
    { token, method: "POST" },
  );

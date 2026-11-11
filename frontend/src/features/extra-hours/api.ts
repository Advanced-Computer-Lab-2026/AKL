import { apiRequest, apiRequestPage, apiDownload } from "@/lib/api";
import type { HoursRequest, Detail, Options, StudentMatch } from "./types";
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

import { apiRequest } from "@/lib/api";

import type { AcademicTerm, TermDates, TermInput } from "./types";

export function fetchTerms(token: string) {
  return apiRequest<AcademicTerm[]>("/academic-terms", { token });
}

export function fetchTerm(token: string, termId: string) {
  return apiRequest<AcademicTerm>(`/academic-terms/${termId}`, { token });
}

export function createTerm(token: string, body: TermInput) {
  return apiRequest<AcademicTerm>("/academic-terms", {
    method: "POST",
    body,
    token,
  });
}

/** A term's academic year and season are fixed, so only its dates are sent. */
export function updateTerm(token: string, termId: string, body: TermDates) {
  return apiRequest<AcademicTerm>(`/academic-terms/${termId}`, {
    method: "PATCH",
    body,
    token,
  });
}

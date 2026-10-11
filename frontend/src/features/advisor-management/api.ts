import { apiRequest } from "@/lib/api";
import type { AssignedAdvisor } from "@/lib/auth-types";

export interface Advisor {
  fullName: string;
  email: string;
}

export interface AdvisorOption {
  id: string;
  fullName: string;
  isRemoved: boolean;
  /** Needed to assign. The server must include it in advisor-options. */
  email?: string;
}

export async function addAdvisor(email: string, token: string) {
  return apiRequest<{ fullName: string }>("/advisors", {
    method: "POST",
    body: { email },
    token,
  });
}

/** `force` removes an advisor who still has students, leaving them unassigned. */
export async function removeAdvisor(email: string, token: string, force = false) {
  return apiRequest<null>(`/advisors/${encodeURIComponent(email)}${force ? "?force=true" : ""}`, {
    method: "DELETE",
    token,
  });
}

export async function assignAdvisor(studentId: string, advisorEmail: string, token: string) {
  return apiRequest<null>(`/students/${studentId}/advisor`, {
    method: "PATCH",
    body: { advisorEmail },
    token,
  });
}

export async function getAdvisorOptions(token: string) {
  return apiRequest<AdvisorOption[]>("/students/advisor-options", {
    token,
  });
}

export async function getMyAdvisor(token: string) {
  return apiRequest<{ advisor: AssignedAdvisor | null }>("/profile/me/advisor", {
    token,
  });
}
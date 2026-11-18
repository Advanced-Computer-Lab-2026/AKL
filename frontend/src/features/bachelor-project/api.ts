import { apiRequest } from "@/lib/api";

import type { BachelorProjectState, ProjectSeason } from "./types";

const projectPath = (studentId: string) =>
  `/students/${encodeURIComponent(studentId)}/bachelor-project`;

/** The student's bachelor project, eligibility and whether it can change now. */
export function fetchBachelorProject(token: string, studentId: string) {
  return apiRequest<BachelorProjectState>(projectPath(studentId), { token });
}

/** Adds the project to the student's schedule, or changes its season. */
export function saveBachelorProject(
  token: string,
  studentId: string,
  season: ProjectSeason,
) {
  return apiRequest<BachelorProjectState>(projectPath(studentId), {
    method: "PUT",
    body: { season },
    token,
  });
}

export function removeBachelorProject(token: string, studentId: string) {
  return apiRequest<BachelorProjectState>(projectPath(studentId), {
    method: "DELETE",
    token,
  });
}

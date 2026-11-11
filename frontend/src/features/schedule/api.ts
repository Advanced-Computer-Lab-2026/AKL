import { apiRequest, apiRequestPage } from "@/lib/api";

import type {
  CourseEligibility,
  CreditHours,
  DraftEntryInput,
  GroupSchedule,
  GroupScheduleInput,
  OfferingOption,
  ScheduleTemplate,
  ScheduleValidation,
  ScheduleView,
  SwapOptions,
  TemplateInput,
} from "./types";

export function fetchMySchedule(token: string) {
  return apiRequest<ScheduleView>("/schedules/me", { token });
}

/** Req 34: the signed-in normal student's whole-schedule swap options. */
export function fetchSwapOptions(token: string) {
  return apiRequest<SwapOptions>("/schedules/me/swap-options", { token });
}

/** Finalizes a Ready for Student Review advising schedule (seats, enrollments). */
export function processSchedule(token: string, studentId: string) {
  return apiRequest<unknown>(
    `/extra-hours/students/${encodeURIComponent(studentId)}/process`,
    { token, method: "POST" },
  );
}

/** Every issue that would block processing an advising student's schedule. */
export function fetchScheduleValidation(token: string, studentId: string) {
  return apiRequest<ScheduleValidation>(
    `/extra-hours/students/${encodeURIComponent(studentId)}/validation`,
    { token },
  );
}

/** Which of the term's offerings an advising student may take, and why not. */
export function fetchCourseEligibility(token: string, studentId: string) {
  return apiRequest<CourseEligibility>(
    `/students/${encodeURIComponent(studentId)}/course-eligibility`,
    { token },
  );
}

/** An advising student's allowed and extra hours, for the draft editor. */
export function fetchCreditHours(token: string, studentId: string) {
  return apiRequest<CreditHours>(
    `/students/${encodeURIComponent(studentId)}/credit-hours`,
    { token },
  );
}

export function fetchStudentSchedule(token: string, studentId: string) {
  return apiRequest<ScheduleView>(`/students/${studentId}/schedule`, {
    token,
  });
}

export function assignStudentToTemplate(
  token: string,
  studentId: string,
  templateId: string,
) {
  return apiRequest<unknown>(`/students/${studentId}/standard-schedule`, {
    method: "PUT",
    body: { templateId },
    token,
  });
}

export function markScheduleReady(token: string, studentId: string) {
  return apiRequest<unknown>(`/students/${studentId}/schedule/ready`, {
    method: "POST",
    token,
  });
}

/** The term's offerings and slots, for advisors and coordinators building a draft. */
export function fetchScheduleOptions(token: string) {
  return apiRequest<OfferingOption[]>("/schedules/options", { token });
}

export function saveDraftSchedule(
  token: string,
  studentId: string,
  entries: DraftEntryInput[],
  /** Coordinator only; leave undefined to keep the current value. */
  approvedExtraHours?: number,
) {
  return apiRequest<unknown>(`/students/${studentId}/draft-schedule`, {
    method: "PUT",
    body: { entries, approvedExtraHours },
    token,
  });
}

export function fetchGroups(token: string) {
  return apiRequest<GroupSchedule[]>("/group-schedules", { token });
}

/** One sorted page of group schedules; `query` is a stable "sortBy=…&page=…" string. */
export function fetchGroupsPage(token: string, query: string) {
  return apiRequestPage<GroupSchedule>(`/group-schedules?${query}`, { token });
}

export function fetchGroup(token: string, groupId: string) {
  return apiRequest<GroupSchedule>(`/group-schedules/${groupId}`, { token });
}

export function saveGroup(
  token: string,
  groupId: string | undefined,
  body: GroupScheduleInput,
) {
  return apiRequest<GroupSchedule>(
    groupId ? `/group-schedules/${groupId}` : "/group-schedules",
    { method: groupId ? "PATCH" : "POST", body, token },
  );
}

export function deleteGroup(token: string, groupId: string) {
  return apiRequest<null>(`/group-schedules/${groupId}`, {
    method: "DELETE",
    token,
  });
}

export function deleteTemplate(token: string, templateId: string) {
  return apiRequest<null>(`/schedule-templates/${templateId}`, {
    method: "DELETE",
    token,
  });
}

export function fetchTemplates(token: string) {
  return apiRequest<ScheduleTemplate[]>("/schedule-templates", { token });
}

/** One sorted page of templates; `query` is a stable "sortBy=…&page=…" string. */
export function fetchTemplatesPage(token: string, query: string) {
  return apiRequestPage<ScheduleTemplate>(`/schedule-templates?${query}`, {
    token,
  });
}

export function fetchTemplate(token: string, templateId: string) {
  return apiRequest<ScheduleTemplate>(`/schedule-templates/${templateId}`, {
    token,
  });
}

export function fetchOfferingOptions(token: string) {
  return apiRequest<OfferingOption[]>("/schedule-templates/options", {
    token,
  });
}

export function setTemplateStatus(
  token: string,
  templateId: string,
  publicationStatus: ScheduleTemplate["publicationStatus"],
) {
  return apiRequest<ScheduleTemplate>(`/schedule-templates/${templateId}`, {
    method: "PATCH",
    body: { publicationStatus },
    token,
  });
}

export function saveTemplate(
  token: string,
  templateId: string | undefined,
  body: TemplateInput,
) {
  return apiRequest<ScheduleTemplate>(
    templateId ? `/schedule-templates/${templateId}` : "/schedule-templates",
    { method: templateId ? "PATCH" : "POST", body, token },
  );
}

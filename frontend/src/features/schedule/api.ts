import { apiRequest, apiRequestPage } from "@/lib/api";

import type {
  AutoDraftResult,
  CalendarConnectionStatus,
  CalendarOAuthUrlResponse,
  CalendarProvider,
  CalendarSyncResult,
  CourseEligibility,
  CreditHours,
  DraftEntryInput,
  GeneratedPlan,
  GeneratorInput,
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

/** Req 39/42: the server derives ownership from the signed-in student. */
export function withdrawScheduleRequest(
  token: string,
  kind: "swap" | "slot-change",
  requestId: string,
) {
  const collection = kind === "swap" ? "swap-requests" : "change-requests";
  return apiRequest<unknown>(
    `/schedules/me/${collection}/${encodeURIComponent(requestId)}/withdraw`,
    { token, method: "POST" },
  );
}

/** Req 34: the signed-in normal student's tutorial previews. */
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

/** Req 82: returns a processed advising schedule to Draft, hidden from the student. */
export function reopenSchedule(token: string, studentId: string, note: string) {
  return apiRequest<unknown>(
    `/extra-hours/students/${encodeURIComponent(studentId)}/reopen`,
    { token, method: "POST", body: { note } },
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
) {
  return apiRequest<unknown>(`/students/${studentId}/draft-schedule`, {
    method: "PUT",
    body: { entries },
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

/** Req 116: current student's third-party calendar OAuth connection status. */
export function fetchCalendarConnectionStatus(token: string) {
  return apiRequest<CalendarConnectionStatus>("/schedules/me/calendar/status", {
    token,
  });
}

/** Req 116: OAuth 2.0 authorization URL for Google Calendar. */
export function fetchCalendarOAuthUrl(
  token: string,
  provider: CalendarProvider,
  redirectUri?: string,
) {
  const params = new URLSearchParams({ provider });
  if (redirectUri) params.set("redirectUri", redirectUri);
  return apiRequest<CalendarOAuthUrlResponse>(
    `/schedules/me/calendar/oauth-url?${params.toString()}`,
    { token },
  );
}

/** Req 116: exchanges OAuth authorization code + state for stored tokens. */
export function completeCalendarOAuth(
  token: string,
  body: { code: string; state: string; redirectUri?: string },
) {
  return apiRequest<CalendarConnectionStatus>(
    "/schedules/me/calendar/callback",
    {
      method: "POST",
      body,
      token,
    },
  );
}

/** Req 116: synchronizes the student's processed schedule into recurring weekly events. */
export function syncScheduleToCalendar(
  token: string,
  provider?: CalendarProvider,
) {
  return apiRequest<CalendarSyncResult>("/schedules/me/calendar/sync", {
    method: "POST",
    body: provider ? { provider } : {},
    token,
  });
}

/** Req 116: disconnects the student's third-party calendar account. */
export function disconnectCalendar(token: string, provider?: CalendarProvider) {
  const query = provider ? `?provider=${encodeURIComponent(provider)}` : "";
  return apiRequest<CalendarConnectionStatus>(
    `/schedules/me/calendar/connection${query}`,
    {
      method: "DELETE",
      token,
    },
  );
}

/** Coordinator: plans the groups, to learn the fewest the lecture halls allow. Saves nothing. */
export function previewGroups(token: string, body: GeneratorInput) {
  return apiRequest<GeneratedPlan>("/schedule-generator/groups/preview", {
    method: "POST",
    body,
    token,
  });
}

/** Coordinator: creates the group schedules (lectures only) of a major and semester cohort. */
export function generateGroups(token: string, body: GeneratorInput) {
  return apiRequest<GeneratedPlan>("/schedule-generator/groups", {
    method: "POST",
    body,
    token,
  });
}

/** Coordinator: plans templates for the saved groups, to learn the minimum per group. Saves nothing. */
export function previewTemplates(token: string, body: GeneratorInput) {
  return apiRequest<GeneratedPlan>("/schedule-generator/templates/preview", {
    method: "POST",
    body,
    token,
  });
}

/** Coordinator: creates unpublished templates (tutorials and labs) for the saved groups. */
export function generateTemplates(token: string, body: GeneratorInput) {
  return apiRequest<GeneratedPlan>("/schedule-generator/templates", {
    method: "POST",
    body,
    token,
  });
}

/** Coordinator, demo mode: plans groups and templates together for a cohort. Saves nothing. */
export function previewDemo(token: string, body: GeneratorInput) {
  return apiRequest<GeneratedPlan>("/schedule-generator/demo", {
    method: "POST",
    body,
    token,
  });
}

/** Builds an advising student's draft: mandatory and semester courses, fewest gaps, some hours kept free. */
export function autoFillDraft(token: string, studentId: string) {
  return apiRequest<AutoDraftResult>(
    `/students/${encodeURIComponent(studentId)}/auto-draft`,
    { method: "POST", body: {}, token },
  );
}

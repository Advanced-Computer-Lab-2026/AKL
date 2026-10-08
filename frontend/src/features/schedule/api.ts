import { apiRequest } from "@/lib/api";

import type {
  OfferingOption,
  ScheduleTemplate,
  ScheduleView,
  TemplateInput,
} from "./types";

export function fetchMySchedule(token: string) {
  return apiRequest<ScheduleView>("/schedules/me", { token });
}

export function fetchStudentSchedule(token: string, studentId: string) {
  return apiRequest<ScheduleView>(`/students/${studentId}/schedule`, {
    token,
  });
}

export function assignStudentToGroup(
  token: string,
  studentId: string,
  groupNumber: number,
) {
  return apiRequest<unknown>(`/students/${studentId}/standard-schedule`, {
    method: "PUT",
    body: { groupNumber },
    token,
  });
}

export function fetchTemplates(token: string) {
  return apiRequest<ScheduleTemplate[]>("/schedule-templates", { token });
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

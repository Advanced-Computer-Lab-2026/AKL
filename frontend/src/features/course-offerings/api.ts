import { apiRequest } from "@/lib/api";
import type { CourseOffering, CourseOfferingInput, SlotGroup, SlotGroupInput } from "./types";

export interface InstructorOption {
  id?: string;
  _id?: string;
  fullName: string;
  email?: string;
}

export function fetchInstructors(token: string) {
  return apiRequest<InstructorOption[]>("/course-offerings/instructors", { token });
}

export function fetchCourseOfferings(token: string, termId?: string) {
  const params = new URLSearchParams();
  if (termId) params.set("term", termId);
  params.set("limit", "1000");
  return apiRequest<CourseOffering[]>(`/course-offerings?${params.toString()}`, { token });
}

export function fetchCourseOffering(token: string, id: string) {
  return apiRequest<CourseOffering>(`/course-offerings/${id}`, { token });
}

export function createCourseOffering(token: string, body: CourseOfferingInput) {
  return apiRequest<CourseOffering>("/course-offerings", {
    method: "POST",
    body,
    token,
  });
}

export function updateCourseOffering(token: string, id: string, body: Partial<CourseOfferingInput>) {
  return apiRequest<CourseOffering>(`/course-offerings/${id}`, {
    method: "PUT",
    body,
    token,
  });
}

export function deleteCourseOffering(token: string, id: string) {
  return apiRequest<void>(`/course-offerings/${id}`, {
    method: "DELETE",
    token,
  });
}

export function publishCourseOffering(token: string, id: string) {
  return apiRequest<CourseOffering>(`/course-offerings/${id}/publish`, {
    method: "PUT",
    body: { publicationStatus: "PUBLISHED" },
    token,
  });
}

export function unpublishCourseOffering(token: string, id: string) {
  return apiRequest<CourseOffering>(`/course-offerings/${id}/publish`, {
    method: "PUT",
    body: { publicationStatus: "UNPUBLISHED" },
    token,
  });
}

export function fetchSlotGroups(token: string, offeringId: string) {
  return apiRequest<SlotGroup[]>(`/course-offerings/${offeringId}/slots`, { token });
}

export function createSlotGroup(token: string, offeringId: string, body: SlotGroupInput) {
  return apiRequest<SlotGroup>(`/course-offerings/${offeringId}/slots`, {
    method: "POST",
    body,
    token,
  });
}

export function updateSlotGroup(token: string, offeringId: string, slotId: string, body: Partial<SlotGroupInput>) {
  return apiRequest<SlotGroup>(`/course-offerings/${offeringId}/slots/${slotId}`, {
    method: "PUT",
    body,
    token,
  });
}

export function deleteSlotGroup(token: string, offeringId: string, slotId: string) {
  return apiRequest<void>(`/course-offerings/${offeringId}/slots/${slotId}`, {
    method: "DELETE",
    token,
  });
}

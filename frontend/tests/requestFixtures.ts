import { vi } from "vitest";
import type {
  SlotChangeRequest,
  SlotChangeStatus,
} from "@/features/schedule/types";

export const fetchMock = vi.fn<typeof fetch>();
export const reply = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
const original = {
  _id: "original-slot",
  groupNumber: 1,
  day: "MONDAY",
  startTime: "09:00",
  endTime: "10:00",
  room: "C1",
};
const replacement = {
  ...original,
  _id: "replacement-slot",
  groupNumber: 2,
  day: "TUESDAY",
  room: "C2",
};
export const record = (status: SlotChangeStatus): SlotChangeRequest => ({
  _id: status.toLowerCase(),
  course: { code: "CS101", name: "Computer Science" },
  offering: "offering",
  componentType: "LECTURE",
  currentSlot: original,
  preferenceNote: "Prefer Tuesday",
  createdAt: "2026-11-18T10:30:00.000Z",
  status,
  ...(status === "APPROVED"
    ? { response: "Tuesday approved", replacementSlot: replacement }
    : {}),
  ...(status === "REJECTED" ? { response: "Keep the current lecture" } : {}),
});
export const listing = (requests: SlotChangeRequest[]) => ({
  requests,
  canRequest: false,
  advisingDeadline: null,
});

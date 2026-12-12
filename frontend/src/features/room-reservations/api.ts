import { apiRequest, apiRequestPage } from "@/lib/api";

export type RoomType =
  | "LECTURE_ROOM"
  | "COMPUTER_LAB"
  | "ELECTRONICS_LAB"
  | "CIRCUITS_LAB"
  | "CHEMISTRY_LAB"
  | "PHYSICS_LAB";

export type RoomDay =
  | "SATURDAY"
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY";

export type RoomRequestReason = "PROJECT" | "STUDY" | "OFFICE_HOURS" | "OTHER";
export type RoomRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

/** One class period of the week: 1 to 5, with its clock times ("08:15"). */
export interface PeriodRef {
  period: number;
  start: string;
  end: string;
}

/** What a student sees for a period: never how many places are left. */
export type CellState = "AVAILABLE" | "REQUESTED" | "UNAVAILABLE" | "PASSED";

export interface Quota {
  used: number;
  limit: number;
}

export interface WeekRange {
  /** "2026-12-12" */
  start: string;
  end: string;
}

export interface Availability {
  week: WeekRange;
  roomType: RoomType;
  quota: Quota;
  days: { day: RoomDay; periods: (PeriodRef & { state: CellState })[] }[];
}

export interface RoomRequestRow {
  id: string;
  student: { id: string; fullName: string; studentId: string | null } | null;
  roomType: RoomType;
  day: RoomDay;
  period: number;
  start: string;
  end: string;
  weekStart: string;
  reason: RoomRequestReason;
  note: string;
  status: RoomRequestStatus;
  /** The room the coordinator gave the student (accepted requests). */
  room: { id: string; name: string } | null;
  /** The coordinator's note, or the fixed reason when the room type filled up. */
  decisionNote: string;
  autoRejected: boolean;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
  /** What is left for the room type then; coordinators only, while pending. */
  capacity: { remaining: number; total: number } | null;
}

export interface FreeRoom {
  id: string;
  name: string;
  used: number;
  capacity: number;
  remaining: number;
}

export interface BoardCell extends PeriodRef {
  total: number;
  remaining: number;
  rooms: FreeRoom[];
}

export interface Board {
  week: WeekRange;
  roomType: RoomType;
  days: { day: RoomDay; periods: BoardCell[] }[];
}

const BASE = "/room-reservations";

export const fetchAvailability = (token: string, roomType: RoomType) =>
  apiRequest<Availability>(`${BASE}/availability?type=${roomType}`, { token });

export function createRoomRequest(
  token: string,
  body: {
    roomType: RoomType;
    day: RoomDay;
    period: number;
    reason: RoomRequestReason;
    note: string;
  },
) {
  return apiRequest<{ request: RoomRequestRow }>(`${BASE}/requests`, {
    token,
    method: "POST",
    body,
  });
}

export const fetchMyRoomRequests = (token: string, scope: "week" | "all") =>
  apiRequest<{ week: WeekRange; quota: Quota; requests: RoomRequestRow[] }>(
    `${BASE}/requests/mine?scope=${scope}`,
    { token },
  );

export const cancelRoomRequest = (token: string, id: string) =>
  apiRequest<{ request: RoomRequestRow }>(
    `${BASE}/requests/${encodeURIComponent(id)}/cancel`,
    { token, method: "POST" },
  );

/** Every request for the coordinator; `query` holds the filters, page and limit. */
export const fetchRoomRequests = (token: string, query: string) =>
  apiRequestPage<RoomRequestRow>(`${BASE}/requests?${query}`, { token });

export const fetchRoomsForRequest = (token: string, id: string) =>
  apiRequest<{ rooms: FreeRoom[] }>(
    `${BASE}/requests/${encodeURIComponent(id)}/rooms`,
    { token },
  );

export function decideRoomRequest(
  token: string,
  id: string,
  body: { outcome: "APPROVED" | "REJECTED"; roomId?: string; note: string },
) {
  return apiRequest<{ request: RoomRequestRow; autoRejected: string[] }>(
    `${BASE}/requests/${encodeURIComponent(id)}/decision`,
    { token, method: "POST", body },
  );
}

export const fetchRoomBoard = (token: string, roomType: RoomType) =>
  apiRequest<Board>(`${BASE}/board?type=${roomType}`, { token });

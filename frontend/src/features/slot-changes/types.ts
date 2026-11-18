import type { PageMeta } from "@/lib/api";

export type SlotChangeStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

export type SlotType = "LECTURE" | "TUTORIAL" | "LAB";

export type Day =
  | "SATURDAY"
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY";

/** One lecture, tutorial or lab group, as the screens show it. */
export interface SlotSummary {
  id: string;
  type: SlotType;
  groupNumber: number;
  day: Day;
  /** "HH:MM", 24-hour. */
  startTime: string;
  endTime: string;
  room: string;
}

export interface SlotChangeRow {
  id: string;
  status: SlotChangeStatus;
  createdAt: string;
  statusUpdatedAt: string;
  student: {
    id: string;
    fullName: string;
    /** "64-12345" */
    studentId: string | null;
    email: string;
    major: string | null;
    currentSemester: number | null;
  } | null;
  /** The student's current advisor. */
  advisor: { id: string; fullName: string | null } | null;
  course: { id: string; code: string; name: string } | null;
  slotType: SlotType;
  currentSlot: SlotSummary | null;
  /** The student's preference, e.g. a group or a day. */
  note: string | null;
  /** Set once approved. */
  replacementSlot: SlotSummary | null;
  responseNote: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

/** A slot of the student's schedule that overlaps a candidate. */
export interface SlotClash {
  courseCode: string;
  type: SlotType;
  day: Day;
  startTime: string;
  endTime: string;
}

interface SlotSeats {
  seatsLeft: number;
  maxCapacity: number;
}

/** Another group of the same course and component the student could move to. */
export interface SlotAlternative extends SlotSummary, SlotSeats {
  clashes: SlotClash[];
  /** True when it can be chosen: a seat is left, nothing overlaps, the schedule is still open. */
  isSelectable: boolean;
  /** Why not, when it can't be chosen for a reason of its own. */
  problem: { code: string; message: string } | null;
}

export interface SlotComparison {
  /** False once the schedule can no longer change; the request can then only be rejected. */
  canApprove: boolean;
  approveBlock: { code: string; message: string } | null;
  current: (SlotSummary & SlotSeats) | null;
  alternatives: SlotAlternative[];
}

export interface SlotChangeDetail extends SlotChangeRow {
  scheduleStatus: string | null;
  /** True while the request is pending. */
  canDecide: boolean;
  /** Only for a pending request. */
  comparison: SlotComparison | null;
}

export interface SlotChangeListMeta extends PageMeta {
  totalPages: number;
  term: { academicYear: string; season: string } | null;
  /** Everything the actor may see this term, and how much of it is still pending, whatever the filters. */
  counts: { all: number; pending: number };
  options: {
    courses: { id: string; code: string; name: string }[];
    /** Only for the Coordinator; null for an Advisor, whose list is their own students'. */
    advisors: { id: string; fullName: string; isRemoved: boolean }[] | null;
  };
}

export interface SlotChangeDecision {
  decision: "APPROVED" | "REJECTED";
  /** Required to approve. */
  replacementSlotId?: string;
  note?: string;
}

export interface Person {
  _id: string;
  fullName: string;
  email: string;
  studentProfile?: { studentId: string };
}
export interface Entry {
  offering: string;
  lectureSlot?: string;
  tutorialSlot?: string;
  labSlot?: string;
  lectureSlot2?: string;
  tutorialSlot2?: string;
  labSlot2?: string;
}
export interface Item {
  course: string;
  code: string;
  name: string;
  hours: number;
  repeated: boolean;
  rateCents: number;
  amountCents: number;
}
export interface HoursRequest {
  _id: string;
  student: Person | string;
  requestedBy: Person | string;
  decision: string;
  settlementOption: string;
  settlementStatus: string;
  requestedHours: number;
  standardAllowance: number;
  totalHours: number;
  graduatingWithinYear: boolean;
  amountCents: number;
  items: Item[];
  responseNote?: string;
  createdAt: string;
  history: { action: string; note?: string; at: string }[];
}
export type ExtraHoursDecision =
  "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN" | "CANCELLED";
export type SettlementOption = "NONE" | "WALLET" | "GATEWAY" | "INSTALLMENT";
export type SettlementStatus =
  | "NOT_APPLICABLE"
  | "AWAITING_PAYMENT_CHOICE"
  | "PROCESSING"
  | "PAID"
  | "DEFERRED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";
/** A user the list populates: name, email and, for students, the GUC ID. */
export interface PersonRef {
  _id: string;
  fullName: string;
  email: string;
  studentProfile?: { studentId?: string };
}
/** One event in a request's life, e.g. SUBMITTED, APPROVED, PAID (#95). */
export interface HistoryEntry {
  /** User id of whoever did it. */
  actor?: string;
  action: string;
  note?: string;
  at: string;
}
/** One row of GET /extra-hours, with student, advisor and decider populated (#84). */
export interface ExtraHoursRequestRow {
  _id: string;
  student: PersonRef;
  requestedBy: PersonRef | null;
  decisionBy?: PersonRef | null;
  decision: ExtraHoursDecision;
  settlementOption: SettlementOption;
  settlementStatus: SettlementStatus;
  requestedHours: number;
  /** The allowance and total checked when the request was submitted. */
  standardAllowance: number;
  totalHours: number;
  graduatingWithinYear: boolean;
  amountCents: number;
  items: Item[];
  responseNote?: string;
  /** Oldest first: who did what, when, with any note (#95). */
  history: HistoryEntry[];
  createdAt: string;
}
/** How an approved request was paid or deferred (one per request). */
export interface Settlement {
  /** The transaction reference (gateway session, or our own for the wallet). */
  reference: string;
  method: SettlementOption;
  status: SettlementStatus;
  amountCents?: number;
  /** When it was paid or the deferral confirmed. */
  settledAt?: string;
  /** Deferred only: the installment it was added to, and when that is due. */
  installmentReference?: string;
  dueDate?: string;
  /** When a payment was refunded or a deferred charge cancelled. */
  reversedAt?: string;
}
export interface Detail {
  request: Omit<
    ExtraHoursRequestRow,
    "student" | "requestedBy" | "decisionBy"
  > & {
    student: Person | string;
    requestedBy: Person | string;
    decisionBy?: Person | string | null;
  };
  settlement: Settlement | null;
  attempts: { _id: string; status: string; createdAt: string }[];
}
/** An advising student found by the staff search. */
export interface StudentMatch {
  id: string;
  fullName: string;
  email: string;
  /** "64-12345" */
  studentId: string | null;
}
/** A published offering of the current term, with its catalogue course. */
export interface OptionOffering {
  _id: string;
  course: {
    code: string;
    name: string;
    lectureHours: number;
    tutorialHours: number;
    labHours: number;
  };
}
/** GET /extra-hours/students/:studentId/options */
export interface Options {
  student: { id: string; fullName: string; studentId?: string };
  term: { _id: string; academicYear?: string; season: string };
  schedule: { workflowStatus: string; entries: Entry[] } | null;
  /** `standard` is already reduced on probation. */
  /** `standard` is 0 in the bachelor project's term: every course is then extra hours. */
  allowance: {
    standard: number;
    probation: boolean;
    hasBachelorProject?: boolean;
  };
  /** The coordinator's graduation evidence for this term, if any. */
  assessment: { expectedGraduationDate: string | null } | null;
  isMine?: boolean;
  offerings: OptionOffering[];
  slots: {
    _id: string;
    offering: string;
    type: string;
    day: string;
    startTime: string;
    endTime: string;
    assignedCount: number;
    maxCapacity: number;
    groupNumber: number;
  }[];
}
export const money = (cents: number) =>
  new Intl.NumberFormat("en-EG", { style: "currency", currency: "EGP" }).format(
    cents / 100,
  );

import type {
  ExtraHoursDecision,
  SettlementOption,
  SettlementStatus,
} from "./types";

type PillTone = "default" | "active" | "muted" | "on" | "off";

export const DECISION_LABEL: Record<ExtraHoursDecision, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  CANCELLED: "Cancelled",
};

/** Pending waits on the coordinator, so it stands out. */
export const DECISION_TONE: Record<ExtraHoursDecision, PillTone> = {
  PENDING: "active",
  APPROVED: "on",
  REJECTED: "off",
  WITHDRAWN: "muted",
  CANCELLED: "muted",
};

/**
 * #95: what each history entry means. Approval leaves the request awaiting
 * the student's payment choice, so it says so; PAID depends on the method.
 */
export const HISTORY_ACTION_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted",
  APPROVED: "Approved · awaiting payment choice",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  PAID: "Paid",
  DEFERRED: "Deferred to the next installment",
  GATEWAY_STARTED: "Card payment started",
  GATEWAY_FAILED: "Card payment failed",
  GATEWAY_CANCELLED: "Card payment cancelled",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded to the wallet",
  DEFERRED_CHARGE_CANCELLED: "Deferred charge removed from installment",
};

export const SETTLEMENT_OPTION_LABEL: Record<SettlementOption, string> = {
  NONE: "Not chosen",
  WALLET: "Wallet",
  GATEWAY: "Card payment",
  INSTALLMENT: "Next installment",
};

/** Waiting on the student stands out; settled is done; failed is an error. */
export const SETTLEMENT_STATUS_TONE: Record<SettlementStatus, PillTone> = {
  NOT_APPLICABLE: "muted",
  AWAITING_PAYMENT_CHOICE: "active",
  PROCESSING: "default",
  PAID: "on",
  DEFERRED: "on",
  FAILED: "off",
  CANCELLED: "muted",
  REFUNDED: "muted",
};

export const SETTLEMENT_STATUS_LABEL: Record<SettlementStatus, string> = {
  NOT_APPLICABLE: "Not applicable",
  AWAITING_PAYMENT_CHOICE: "Awaiting payment choice",
  PROCESSING: "Processing",
  PAID: "Paid",
  DEFERRED: "Deferred to next installment",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

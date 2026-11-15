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

export const SETTLEMENT_OPTION_LABEL: Record<SettlementOption, string> = {
  NONE: "Not chosen",
  WALLET: "Wallet",
  GATEWAY: "Card payment",
  INSTALLMENT: "Next installment",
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

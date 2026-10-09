import type { WalletTransaction } from "./api";

/** "1250.5" + "EGP" -> "EGP 1,250.50" */
export function formatMoney(amount: string, currency: string) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(Number(amount));
}

/** "9 Oct 2026, 14:05" */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const TRANSACTION_TYPE_LABEL: Record<WalletTransaction["type"], string> =
  {
    REFUND_CREDIT: "Refund credit",
    PAYMENT_DEBIT: "Payment debit",
  };

const RELATED_LABEL = { REQUEST: "Request", PAYMENT: "Payment" } as const;

/** "Request …a1b2c3": the end of the id is enough to tell records apart. */
export function formatRelated(related: WalletTransaction["related"]) {
  if (!related) return null;
  return `${RELATED_LABEL[related.model]} …${related.id.slice(-6)}`;
}

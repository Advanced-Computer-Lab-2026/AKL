import { apiRequest, apiRequestPage } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

/** GET /api/students/me/wallet. Money comes as strings ("1250.50"). */
export interface WalletBalance {
  balance: string;
  currency: string;
  /** null when the student has no wallet yet (balance "0") */
  updatedAt: string | null;
}

export interface WalletTransaction {
  id: string;
  type: "REFUND_CREDIT" | "PAYMENT_DEBIT";
  /** Always positive; `type` says which way it went. */
  amount: string;
  balanceAfter: string;
  date: string;
  related: { model: "REQUEST" | "PAYMENT"; id: string } | null;
}

export function fetchWallet(token: string) {
  return apiRequest<WalletBalance>("/students/me/wallet", { token });
}

/** GET /api/students/me/wallet/transactions?page=n, newest first. */
export function fetchWalletTransactions(
  token: string,
  page: number,
  pageSize = DEFAULT_LIST_PAGE_SIZE,
) {
  return apiRequestPage<WalletTransaction>(
    `/students/me/wallet/transactions?page=${page}&limit=${pageSize}`,
    { token },
  );
}

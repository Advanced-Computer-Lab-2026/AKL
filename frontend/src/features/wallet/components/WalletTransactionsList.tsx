import { ReceiptText } from "lucide-react";
import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { cn } from "@/lib/utils";

import { fetchWalletTransactions, type WalletTransaction } from "../api";
import {
  TRANSACTION_TYPE_LABEL,
  formatDateTime,
  formatMoney,
  formatRelated,
} from "../format";

function columns(currency: string): DataTableColumn<WalletTransaction>[] {
  return [
    {
      key: "date",
      header: "Date",
      isRowHeader: true,
      cell: (tx) => (
        <span className="whitespace-nowrap">{formatDateTime(tx.date)}</span>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (tx) => TRANSACTION_TYPE_LABEL[tx.type],
    },
    {
      key: "related",
      header: "Related to",
      cell: (tx) =>
        formatRelated(tx.related) ?? (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      key: "amount",
      header: "Amount",
      isCardAside: true,
      className: "text-right tabular-nums",
      cell: (tx) => {
        const isCredit = tx.type === "REFUND_CREDIT";
        return (
          <span
            className={cn(
              "font-semibold whitespace-nowrap",
              !isCredit && "text-muted-foreground",
            )}
          >
            {isCredit ? "+" : "−"}
            {formatMoney(tx.amount, currency)}
          </span>
        );
      },
    },
    {
      key: "balanceAfter",
      header: "Balance after",
      className: "text-right tabular-nums",
      cell: (tx) => (
        <span className="whitespace-nowrap">
          {formatMoney(tx.balanceAfter, currency)}
        </span>
      ),
    },
  ];
}

interface WalletTransactionsListProps {
  currency: string;
}

/** #89: refund credits and payment debits, newest first, a page at a time. */
export function WalletTransactionsList({
  currency,
}: WalletTransactionsListProps) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const { state, reload } = useApiResource(
    fetchWalletTransactions,
    page,
    pageSize,
  );

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading transactions"
    >
      {({ items, meta }) => (
        <ListPanel
          title="Transaction history"
          description={`${meta.total} ${meta.total === 1 ? "transaction" : "transactions"}`}
          footer={
            meta.total > meta.limit && (
              <Pagination
                meta={meta}
                onPageChange={setPage}
                onPageSizeChange={(nextPageSize) => {
                  setPageSize(nextPageSize);
                  setPage(1);
                }}
              />
            )
          }
        >
          {items.length === 0 ? (
            <ListEmptyState
              icon={ReceiptText}
              message="No transactions yet. Refunds and payments will appear here."
            />
          ) : (
            <DataTable
              caption="Wallet transactions, newest first"
              columns={columns(currency)}
              rows={items}
              getRowKey={(tx) => tx.id}
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}

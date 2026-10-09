import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchWallet } from "../api";
import { formatDateTime, formatMoney } from "../format";
import { WalletTransactionsList } from "./WalletTransactionsList";

/** #89: the advising student's wallet balance and transaction history. */
export function WalletView() {
  const { state, reload } = useApiResource(fetchWallet);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading wallet"
    >
      {({ balance, currency, updatedAt }) => (
        <div className="flex max-w-4xl flex-col gap-6">
          <section
            aria-labelledby="wallet-balance"
            className="rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6"
          >
            <h2
              id="wallet-balance"
              className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              Wallet balance
            </h2>
            <p className="mt-1 font-heading text-4xl font-semibold tabular-nums">
              {formatMoney(balance, currency)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {updatedAt
                ? `Updated ${formatDateTime(updatedAt)}`
                : "No wallet activity yet."}
            </p>
          </section>

          <WalletTransactionsList currency={currency} />
        </div>
      )}
    </ResourceContent>
  );
}

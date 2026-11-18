import * as React from "react";
import { toast } from "sonner";

import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

import {
  fetchMyWalletBalance,
  settleExtraHoursRequest,
  startCardCheckout,
} from "../api";
import { formatEgp } from "../requestRules";

interface PayOptionProps {
  id: string;
  title: string;
  detail: React.ReactNode;
  isDisabled: boolean;
  checked: boolean;
  onChange: () => void;
}

/** One way to pay, as a radio card. Card checkout is hosted by Stripe. */
function PayOption({
  id,
  title,
  detail,
  isDisabled,
  checked,
  onChange,
}: PayOptionProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex items-start gap-3 rounded-control border border-border px-3 py-3",
        isDisabled
          ? "cursor-not-allowed bg-muted/40 text-muted-foreground"
          : "cursor-pointer has-[:checked]:border-primary",
      )}
    >
      <input
        id={id}
        type="radio"
        name="pay-method"
        className="mt-1 size-4 shrink-0 accent-primary"
        checked={checked}
        onChange={onChange}
        disabled={isDisabled}
      />
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm">{detail}</span>
      </span>
    </label>
  );
}

interface PayNowBodyProps {
  requestId: string;
  amountCents: number;
  onCancel: () => void;
  onPaid: () => void;
  onBusyChange: (isBusy: boolean) => void;
}

/** The dialog's content; mounts when it opens, so the balance is current. */
function PayNowBody({
  requestId,
  amountCents,
  onCancel,
  onPaid,
  onBusyChange,
}: PayNowBodyProps) {
  const { token } = useAuth();
  const wallet = useApiResource(fetchMyWalletBalance);
  const [isSaving, setIsSaving] = React.useState(false);
  const [method, setMethod] = React.useState<"WALLET" | "GATEWAY">("GATEWAY");
  const amount = formatEgp(amountCents);

  if (wallet.state.status === "loading" && method === "WALLET") {
    return <IconLoader label="Loading your wallet balance" size="sm" />;
  }
  // If the balance can't be read, the server still checks it when paying.
  const balanceCents =
    wallet.state.status === "ready"
      ? Math.round(Number(wallet.state.data.balance) * 100)
      : null;
  const shortCents =
    balanceCents === null ? 0 : Math.max(0, amountCents - balanceCents);
  const canUseWallet = shortCents === 0;

  const pay = async () => {
    if (!token || isSaving || (method === "WALLET" && !canUseWallet)) return;
    setIsSaving(true);
    onBusyChange(true);
    try {
      if (method === "GATEWAY") {
        const checkout = await startCardCheckout(token, requestId);
        window.location.assign(checkout.checkoutUrl);
      } else {
        await settleExtraHoursRequest(token, requestId, "WALLET");
        toast.success(
          `Paid ${amount} from your wallet. Your extra hours are active.`,
        );
        onPaid();
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not start payment.",
      );
    } finally {
      setIsSaving(false);
      onBusyChange(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">Pay {amount} with</legend>
        <PayOption
          id={`pay-wallet-${requestId}`}
          title="Wallet"
          isDisabled={!canUseWallet || isSaving}
          checked={method === "WALLET"}
          onChange={() => setMethod("WALLET")}
          detail={
            balanceCents === null
              ? "Your balance couldn't be loaded; it's checked when you pay."
              : canUseWallet
                ? `Balance ${formatEgp(balanceCents)}, ${formatEgp(balanceCents - amountCents)} after paying.`
                : `Balance ${formatEgp(balanceCents)}: you need ${formatEgp(shortCents)} more.`
          }
        />
        <PayOption
          id={`pay-card-${requestId}`}
          title="Card"
          isDisabled={isSaving}
          checked={method === "GATEWAY"}
          onChange={() => setMethod("GATEWAY")}
          detail="Continue to Stripe test checkout. No real money is charged."
        />
      </fieldset>
      <p className="text-muted-foreground">
        Your extra hours and courses are activated once the payment goes
        through.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={isSaving || (method === "WALLET" && !canUseWallet)}
          onClick={pay}
        >
          {isSaving ? "Paying…" : `Pay ${amount}`}
        </Button>
      </div>
    </div>
  );
}

interface PayNowDialogProps {
  requestId: string;
  amountCents: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once paid, so the list can reload. */
  onSettled: () => void;
}

/**
 * #91: the student pays an approved charge now. The wallet needs enough
 * balance (no split payments); card payment needs the sandbox gateway.
 */
export function PayNowDialog({
  requestId,
  amountCents,
  open,
  onOpenChange,
  onSettled,
}: PayNowDialogProps) {
  const [isBusy, setIsBusy] = React.useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isBusy) onOpenChange(next);
      }}
      title="Pay now"
    >
      {open && (
        <PayNowBody
          requestId={requestId}
          amountCents={amountCents}
          onBusyChange={setIsBusy}
          onCancel={() => onOpenChange(false)}
          onPaid={() => {
            onOpenChange(false);
            onSettled();
          }}
        />
      )}
    </Dialog>
  );
}

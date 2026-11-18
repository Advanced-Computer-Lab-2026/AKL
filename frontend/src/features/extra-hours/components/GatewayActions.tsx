import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { startCardCheckout, updateCardAttempt } from "../api";
import type { Detail } from "../types";

interface GatewayActionsProps {
  requestId: string;
  attempts: Detail["attempts"];
  onUpdated: () => void;
}

/** Recover an interrupted checkout or reconcile its authoritative Stripe state. */
export function GatewayActions({
  requestId,
  attempts,
  onUpdated,
}: GatewayActionsProps) {
  const { token } = useAuth();
  const [isBusy, setIsBusy] = useState(false);
  const attempt = attempts.find((item) => item.status === "PROCESSING");
  const run = async (action: "resume" | "refresh" | "cancel") => {
    if (!token || isBusy) return;
    setIsBusy(true);
    try {
      if (action === "resume") {
        const checkout = await startCardCheckout(token, requestId);
        window.location.assign(checkout.checkoutUrl);
      } else if (attempt) {
        const result = await updateCardAttempt(
          token,
          attempt._id,
          action === "cancel",
        );
        toast.success(
          result.status === "PROCESSING"
            ? "Payment is still pending. Complete or cancel checkout."
            : "Payment status updated.",
        );
        onUpdated();
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update checkout.",
      );
      onUpdated();
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <div className="space-y-3 border-t border-border px-5 py-4">
      <p className="text-sm">
        A card checkout is in progress. Check its status after returning from
        Stripe, or cancel it before choosing another payment method.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={isBusy} onClick={() => run("resume")}>
          Resume card checkout
        </Button>
        <Button
          variant="outline"
          disabled={isBusy || !attempt}
          onClick={() => run("refresh")}
        >
          Check payment status
        </Button>
        <Button
          variant="outline"
          disabled={isBusy || !attempt}
          onClick={() => run("cancel")}
        >
          Cancel checkout
        </Button>
      </div>
    </div>
  );
}

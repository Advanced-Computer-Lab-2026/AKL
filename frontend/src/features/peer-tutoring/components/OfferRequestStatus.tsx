import { RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dateTime";

import type { TutorOffer } from "../types";

interface OfferRequestStatusProps {
  /** A PENDING or REJECTED offer of the student's. */
  offer: TutorOffer;
  isBusy: boolean;
  onReapply: () => void;
  onWithdraw: () => void;
}

/** Where a request to tutor a course stands: waiting for a coordinator, or turned down with a reason. */
export function OfferRequestStatus({ offer, isBusy, onReapply, onWithdraw }: OfferRequestStatusProps) {
  const application = offer.application;
  const isRejected = offer.status === "REJECTED";
  return (
    <>
      {isRejected ? (
        <div className="rounded-large border border-border bg-muted px-3 py-2.5 text-sm">
          <p className="font-semibold">
            The coordinator's answer
            {application?.reviewedAt && (
              <span className="font-normal text-muted-foreground tabular-nums">
                , {formatDate(application.reviewedAt)}
              </span>
            )}
          </p>
          <p className="mt-0.5 whitespace-pre-line">{application?.reviewNote || "No reason given."}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sent{application ? ` on ${formatDate(application.submittedAt)}` : ""}. A coordinator reviews it;
          once approved, students can find you and you can schedule sessions.
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {isRejected && (
          <Button size="lg" variant="secondary" onClick={onReapply}>
            <RotateCcw aria-hidden="true" />
            Ask again
          </Button>
        )}
        <Button size="lg" variant="ghost" disabled={isBusy} onClick={onWithdraw} className="text-destructive">
          <Trash2 aria-hidden="true" />
          {isRejected ? "Remove" : "Withdraw request"}
        </Button>
      </div>
    </>
  );
}

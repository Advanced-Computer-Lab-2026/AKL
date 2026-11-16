import { Download } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { ResourceContent } from "@/components/ResourceContent";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { saveFile } from "@/lib/saveFile";

import { downloadSettlementPdf, getDetail } from "../api";
import { SETTLEMENT_OPTION_LABEL } from "../labels";
import { formatEgp } from "../requestRules";
import type { Settlement } from "../types";

/** "16 Nov 2026" */
const formatDate = (iso: string | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** The fields of a paid receipt, or of a deferred confirmation (never called a receipt). */
function SettlementFields({
  settlement,
  fallbackCents,
}: {
  settlement: Settlement;
  fallbackCents: number;
}) {
  const amount = formatEgp(settlement.amountCents ?? fallbackCents);

  if (settlement.method === "INSTALLMENT") {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="info">
          This is not a receipt: the amount hasn&apos;t been paid yet. It is due
          with your next installment.
        </Alert>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Amount due">{amount}</Field>
          <Field label="Installment">
            {settlement.installmentReference ?? "—"}
          </Field>
          <Field label="Due date">{formatDate(settlement.dueDate)}</Field>
          <Field label="Confirmed on">{formatDate(settlement.settledAt)}</Field>
          <Field label="Reference">{settlement.reference}</Field>
        </dl>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {settlement.reversedAt && (
        <Alert variant="info">
          This payment was refunded to your wallet on{" "}
          {formatDate(settlement.reversedAt)}.
        </Alert>
      )}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Amount paid">{amount}</Field>
        <Field label="Payment method">
          {SETTLEMENT_OPTION_LABEL[settlement.method]}
        </Field>
        <Field label="Paid on">{formatDate(settlement.settledAt)}</Field>
        <Field label="Transaction reference">{settlement.reference}</Field>
      </dl>
    </div>
  );
}

function DownloadPdfButton({ requestId }: { requestId: string }) {
  const { token } = useAuth();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const download = async () => {
    if (!token) return;
    setIsDownloading(true);
    setError(null);
    try {
      const { blob, fileName } = await downloadSettlementPdf(token, requestId);
      saveFile(blob, fileName ?? `extra-hours-${requestId}.pdf`);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The PDF couldn't be downloaded. Please try again.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      {error && <Alert>{error}</Alert>}
      <Button
        disabled={isDownloading}
        aria-busy={isDownloading}
        onClick={download}
      >
        {isDownloading ? <Spinner /> : <Download />}
        {isDownloading ? "Preparing PDF…" : "Download PDF"}
      </Button>
    </>
  );
}

/** The dialog's content; mounts when it opens, so the settlement is loaded then. */
function DocumentBody({
  requestId,
  amountCents,
}: {
  requestId: string;
  amountCents: number;
}) {
  const detail = useApiResource(getDetail, requestId);

  return (
    <ResourceContent
      state={detail.state}
      onRetry={detail.reload}
      loadingLabel="Loading the settlement"
    >
      {({ settlement }) =>
        settlement ? (
          <div className="flex flex-col gap-6 text-sm">
            <SettlementFields
              settlement={settlement}
              fallbackCents={amountCents}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <DownloadPdfButton requestId={requestId} />
            </div>
          </div>
        ) : (
          <Alert variant="info">
            Nothing has been paid or deferred for this request yet.
          </Alert>
        )
      }
    </ResourceContent>
  );
}

interface SettlementDocumentDialogProps {
  requestId: string;
  amountCents: number;
  /** A deferred charge gets a confirmation, never a "receipt". */
  isDeferred: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * #94: the student views and downloads the receipt of a paid charge (method
 * and transaction reference), or the confirmation of a deferred one
 * (installment, amount due and confirmation date).
 */
export function SettlementDocumentDialog({
  requestId,
  amountCents,
  isDeferred,
  open,
  onOpenChange,
}: SettlementDocumentDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isDeferred ? "Deferred-payment confirmation" : "Payment receipt"}
    >
      {open && <DocumentBody requestId={requestId} amountCents={amountCents} />}
    </Dialog>
  );
}

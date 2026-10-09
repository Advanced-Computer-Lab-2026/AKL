import { Download, Loader2, Printer, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Tooltip } from "@/components/Tooltip";
import { Button } from "@/components/ui/button";

import { printSchedule } from "../print";
import type { ScheduleView } from "../types";

interface ScheduleExportActionsProps {
  /** The schedule to export, or null when there isn't one to export yet. */
  schedule: ScheduleView | null;
  /** Why the buttons are disabled; shown on hover and focus. null = enabled. */
  disabledReason: string | null;
}

interface ActionButtonProps {
  icon: LucideIcon;
  label: string;
  /** Why it's disabled (shown as a tip), or null when it can be used. */
  reason: string | null;
  isBusy?: boolean;
  onClick: () => void;
}

/**
 * A disabled action keeps focus (aria-disabled instead of the disabled
 * attribute), looks dimmed with a not-allowed cursor, and says why on hover
 * or focus.
 */
function ActionButton({
  icon: Icon,
  label,
  reason,
  isBusy = false,
  onClick,
}: ActionButtonProps) {
  const isDisabled = reason !== null;

  return (
    <Tooltip
      content={reason}
      className={isDisabled ? "cursor-not-allowed" : undefined}
    >
      <Button
        variant="outline"
        size="lg"
        aria-disabled={isDisabled || isBusy}
        aria-label={
          isDisabled ? `${label} (unavailable: ${reason})` : undefined
        }
        onClick={() => {
          if (!isDisabled && !isBusy) onClick();
        }}
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        {isBusy ? <Loader2 className="animate-spin" /> : <Icon />}
        {isBusy ? "Preparing…" : label}
      </Button>
    </Tooltip>
  );
}

/** "Download" (PDF) and "Print" for the student's schedule. */
export function ScheduleExportActions({
  schedule,
  disabledReason,
}: ScheduleExportActionsProps) {
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);
  const reason = schedule
    ? disabledReason
    : (disabledReason ?? "There is no schedule to export yet.");

  const download = async () => {
    if (!schedule) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const { downloadSchedulePdf } = await import("../pdf/schedulePdf");
      await downloadSchedulePdf(schedule);
    } catch {
      setDownloadError("Couldn't create the PDF. Try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1.5 print:hidden">
      <div className="flex flex-wrap gap-2">
        <ActionButton
          icon={Download}
          label="Download"
          reason={reason}
          isBusy={isDownloading}
          onClick={download}
        />
        <ActionButton
          icon={Printer}
          label="Print"
          reason={reason}
          onClick={printSchedule}
        />
      </div>
      <p role="status" className="text-sm text-destructive empty:hidden">
        {downloadError}
      </p>
    </div>
  );
}

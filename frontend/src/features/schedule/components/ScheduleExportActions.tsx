import {
  CalendarCheck,
  CalendarPlus,
  Download,
  Loader2,
  Printer,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Tooltip } from "@/components/Tooltip";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { completeCalendarOAuth, fetchCalendarConnectionStatus } from "../api";
import { printSchedule } from "../print";
import type { CalendarConnectionStatus, ScheduleView } from "../types";
import { calendarSyncDisabledReason } from "../utils";
import {
  CALENDAR_OAUTH_CHANNEL,
  CalendarSyncDialog,
} from "./CalendarSyncDialog";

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
        className="bg-card aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        {isBusy ? <Loader2 className="animate-spin" /> : <Icon />}
        {isBusy ? "Preparing…" : label}
      </Button>
    </Tooltip>
  );
}

/** "Download" (PDF), "Print", and "Sync Calendar" (OAuth 2.0, Req 116) for the student's schedule. */
export function ScheduleExportActions({
  schedule,
  disabledReason,
}: ScheduleExportActionsProps) {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);
  const [calendarStatus, setCalendarStatus] =
    React.useState<CalendarConnectionStatus | null>(null);
  const [isCalendarDialogOpen, setIsCalendarDialogOpen] = React.useState(false);
  const oauthCode = searchParams.get("code");
  const oauthState = searchParams.get("state");
  const isCompletingOAuth = Boolean(token && oauthCode && oauthState);
  const oauthCompletion = React.useRef<{
    token: string;
    code: string;
    state: string;
    request: Promise<CalendarConnectionStatus>;
  } | null>(null);
  const [oauthMessage, setOauthMessage] = React.useState<{
    variant: "success" | "error";
    text: string;
  } | null>(null);

  const reason = schedule
    ? disabledReason
    : (disabledReason ?? "There is no schedule to export yet.");
  const syncReason = calendarSyncDisabledReason(schedule, reason);

  React.useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    fetchCalendarConnectionStatus(token)
      .then((status) => {
        if (isCurrent) setCalendarStatus(status);
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      isCurrent = false;
    };
  }, [token]);

  React.useEffect(() => {
    if (!token) return;
    const code = oauthCode;
    const state = oauthState;
    if (!code || !state) return;

    let isCurrent = true;
    const redirectUri = `${window.location.origin}${window.location.pathname}`;
    // Reuse the exchange when Strict Mode restarts the effect: OAuth codes
    // can only be exchanged once.
    if (
      oauthCompletion.current?.token !== token ||
      oauthCompletion.current.code !== code ||
      oauthCompletion.current.state !== state
    ) {
      oauthCompletion.current = {
        token,
        code,
        state,
        request: completeCalendarOAuth(token, { code, state, redirectUri }),
      };
    }
    oauthCompletion.current.request
      .then((status) => {
        if (!isCurrent) return;
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel(CALENDAR_OAUTH_CHANNEL);
          channel.postMessage({ type: "OAUTH_CONNECTED", status });
          channel.close();
        }
        if (
          (window.opener && !window.opener.closed) ||
          window.name === "jadwal_google_oauth"
        ) {
          window.opener?.postMessage(
            { type: "OAUTH_CONNECTED", status },
            window.location.origin,
          );
          window.close();
          return;
        }
        setCalendarStatus(status);
        setOauthMessage({
          variant: "success",
          text: `Connected Google Calendar${status.connectedEmail ? ` (${status.connectedEmail})` : ""}.`,
        });
        setIsCalendarDialogOpen(true);
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        const message =
          err instanceof Error
            ? err.message
            : "Couldn't complete the Google Calendar connection.";
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel(CALENDAR_OAUTH_CHANNEL);
          channel.postMessage({ type: "OAUTH_ERROR", error: message });
          channel.close();
        }
        if (
          (window.opener && !window.opener.closed) ||
          window.name === "jadwal_google_oauth"
        ) {
          window.opener?.postMessage(
            { type: "OAUTH_ERROR", error: message },
            window.location.origin,
          );
          window.close();
          return;
        }
        setOauthMessage({
          variant: "error",
          text: message,
        });
      })
      .finally(() => {
        if (!isCurrent) return;
        // Clear callback parameters after consuming the result, so updating
        // the URL cannot cancel the effect before it updates the screen.
        setSearchParams(
          (current) => {
            const nextParams = new URLSearchParams(current);
            for (const key of [
              "code",
              "state",
              "scope",
              "authuser",
              "prompt",
            ]) {
              nextParams.delete(key);
            }
            return nextParams;
          },
          { replace: true },
        );
      });

    return () => {
      isCurrent = false;
    };
  }, [token, oauthCode, oauthState, setSearchParams]);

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
          icon={calendarStatus?.connected ? CalendarCheck : CalendarPlus}
          label={
            calendarStatus?.connected ? "Sync Calendar" : "Connect Calendar"
          }
          reason={syncReason}
          isBusy={isCompletingOAuth}
          onClick={() => setIsCalendarDialogOpen(true)}
        />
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
      {downloadError && <Alert>{downloadError}</Alert>}
      {!isCompletingOAuth && oauthMessage && (
        <Alert variant={oauthMessage.variant}>{oauthMessage.text}</Alert>
      )}
      <CalendarSyncDialog
        open={isCalendarDialogOpen}
        onOpenChange={setIsCalendarDialogOpen}
        token={token}
        status={calendarStatus}
        onStatusChange={setCalendarStatus}
        syncDisabledReason={syncReason}
      />
    </div>
  );
}

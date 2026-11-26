import {
  CalendarCheck,
  CalendarPlus,
  Loader2,
  RefreshCw,
  Unlink,
} from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";
import { Tooltip } from "@/components/Tooltip";
import { Button } from "@/components/ui/button";

import {
  disconnectCalendar,
  fetchCalendarConnectionStatus,
  fetchCalendarOAuthUrl,
  syncScheduleToCalendar,
} from "../api";
import type { CalendarConnectionStatus, CalendarSyncResult } from "../types";
import { DAY_LABEL } from "../utils";
import {
  formatClockRange,
  formatDateTime as formatDateTimeShared,
} from "@/lib/dateTime";

export const CALENDAR_OAUTH_CHANNEL = "jadwal-calendar-oauth";

interface CalendarSyncDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string | null;
  status: CalendarConnectionStatus | null;
  onStatusChange: (status: CalendarConnectionStatus) => void;
  /** Reason why schedule synchronization is disabled, or null when processed. */
  syncDisabledReason: string | null;
}

function formatDateTime(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return formatDateTimeShared(date);
}

export function CalendarSyncDialog({
  open,
  onOpenChange,
  token,
  status,
  onStatusChange,
  syncDisabledReason,
}: CalendarSyncDialogProps) {
  const [busyAction, setBusyAction] = React.useState<
    "connect" | "sync" | "disconnect" | null
  >(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [syncResult, setSyncResult] = React.useState<CalendarSyncResult | null>(
    null,
  );
  const oauthTabRef = React.useRef<Window | null>(null);

  const googleConnection =
    status?.connections.find((c) => c.provider === "GOOGLE") ??
    (status?.connected && status.provider === "GOOGLE"
      ? {
          provider: "GOOGLE" as const,
          connectedEmail: status.connectedEmail,
          lastSyncedAt: status.lastSyncedAt,
          lastSyncedTermId: status.lastSyncedTermId,
          syncedEventsCount: status.syncedEventsCount,
        }
      : null);
  const isGoogleConnected = Boolean(googleConnection);
  const timezone = status?.universityTimezone ?? "Africa/Cairo";

  // Listen for OAuth completion from the newly opened Google verification tab
  React.useEffect(() => {
    if (!token) return;

    const handleConnectedStatus = (nextStatus: CalendarConnectionStatus) => {
      onStatusChange(nextStatus);
      setBusyAction(null);
      setErrorMessage(null);
    };

    const onWindowMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        status?: CalendarConnectionStatus;
        error?: string;
      } | null;
      if (data?.type === "OAUTH_CONNECTED" && data.status) {
        handleConnectedStatus(data.status);
      } else if (data?.type === "OAUTH_ERROR" && data.error) {
        setErrorMessage(data.error);
        setBusyAction(null);
      }
    };

    window.addEventListener("message", onWindowMessage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CALENDAR_OAUTH_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as {
          type?: string;
          status?: CalendarConnectionStatus;
          error?: string;
        } | null;
        if (data?.type === "OAUTH_CONNECTED" && data.status) {
          handleConnectedStatus(data.status);
        } else if (data?.type === "OAUTH_ERROR" && data.error) {
          setErrorMessage(data.error);
          setBusyAction(null);
        }
      };
    }

    return () => {
      window.removeEventListener("message", onWindowMessage);
      channel?.close();
    };
  }, [token, onStatusChange]);

  // Poll whether the Google verification tab was closed by the user
  React.useEffect(() => {
    if (busyAction !== "connect" || !token) return;
    const timer = window.setInterval(() => {
      const tab = oauthTabRef.current;
      if (tab && tab.closed) {
        oauthTabRef.current = null;
        fetchCalendarConnectionStatus(token)
          .then((latest) => {
            onStatusChange(latest);
          })
          .catch(() => {
            // Ignore status poll error
          })
          .finally(() => {
            setBusyAction((current) =>
              current === "connect" ? null : current,
            );
          });
      }
    }, 600);
    return () => window.clearInterval(timer);
  }, [busyAction, token, onStatusChange]);

  const handleConnect = async () => {
    if (!token) return;

    setErrorMessage(null);
    setBusyAction("connect");

    // Open a brand-new tab synchronously on click so browsers never block it or reuse a stale OAuth error tab
    const oauthTab = window.open("about:blank", "_blank");
    if (oauthTab) {
      oauthTab.name = "jadwal_google_oauth";
    }
    oauthTabRef.current = oauthTab;

    try {
      const redirectUri = `${window.location.origin}${window.location.pathname}`;
      const { authorizationUrl } = await fetchCalendarOAuthUrl(
        token,
        "GOOGLE",
        redirectUri,
      );
      if (oauthTab && !oauthTab.closed) {
        oauthTab.location.replace(authorizationUrl);
        oauthTab.focus();
      } else {
        window.open(authorizationUrl, "_blank");
      }
    } catch (err) {
      if (oauthTab && !oauthTab.closed) {
        oauthTab.close();
      }
      oauthTabRef.current = null;
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't start the Google Calendar connection.",
      );
      setBusyAction(null);
    }
  };

  const handleSync = async () => {
    if (!token || !isGoogleConnected || syncDisabledReason !== null) return;
    setBusyAction("sync");
    setErrorMessage(null);
    try {
      const result = await syncScheduleToCalendar(token, "GOOGLE");
      setSyncResult(result);
      if (status) {
        const updatedConnections = status.connections.some(
          (c) => c.provider === "GOOGLE",
        )
          ? status.connections.map((c) =>
              c.provider === "GOOGLE"
                ? {
                    ...c,
                    connectedEmail: result.connectedEmail ?? c.connectedEmail,
                    lastSyncedAt: result.lastSyncedAt,
                    syncedEventsCount: result.syncedEventsCount,
                  }
                : c,
            )
          : [
              ...status.connections,
              {
                provider: "GOOGLE" as const,
                connectedEmail: result.connectedEmail,
                lastSyncedAt: result.lastSyncedAt,
                lastSyncedTermId: null,
                syncedEventsCount: result.syncedEventsCount,
              },
            ];
        onStatusChange({
          ...status,
          connected: true,
          provider: "GOOGLE",
          connectedEmail: result.connectedEmail ?? status.connectedEmail,
          lastSyncedAt: result.lastSyncedAt,
          syncedEventsCount: result.syncedEventsCount,
          connections: updatedConnections,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't synchronize your schedule to Google Calendar.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    if (!token) return;
    setBusyAction("disconnect");
    setErrorMessage(null);
    try {
      const nextStatus = await disconnectCalendar(token, "GOOGLE");
      onStatusChange(nextStatus);
      setSyncResult(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't disconnect the Google Calendar account.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isGoogleConnected ? "Sync calendar" : "Connect calendar"}
      subtitle="Add your weekly classes to Google Calendar. You sign in with Google, so Jadwal never asks for or stores your password."
    >
      <div className="flex flex-col gap-4">
        {googleConnection ? (
          <>
            <div className="flex flex-col gap-1 rounded-xl bg-muted px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Google Calendar
                </span>
                <StatusPill tone="on">Connected</StatusPill>
              </div>
              <p className="font-semibold break-all">
                {googleConnection.connectedEmail}
              </p>
              {googleConnection.lastSyncedAt && (
                <p className="text-sm text-muted-foreground">
                  Last synced {formatDateTime(googleConnection.lastSyncedAt)} ·{" "}
                  {googleConnection.syncedEventsCount} weekly{" "}
                  {googleConnection.syncedEventsCount === 1
                    ? "event"
                    : "events"}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Times use the {timezone} time zone.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <Button
                variant="destructive"
                size="lg"
                disabled={busyAction !== null}
                onClick={handleDisconnect}
              >
                {busyAction === "disconnect" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Unlink />
                )}
                Disconnect
              </Button>

              <Tooltip
                content={syncDisabledReason}
                className={
                  syncDisabledReason !== null ? "cursor-not-allowed" : undefined
                }
              >
                <Button
                  size="lg"
                  aria-disabled={
                    syncDisabledReason !== null || busyAction !== null
                  }
                  onClick={() => {
                    if (syncDisabledReason === null && busyAction === null) {
                      void handleSync();
                    }
                  }}
                  className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
                >
                  {busyAction === "sync" ? (
                    <Loader2 className="animate-spin" />
                  ) : googleConnection.lastSyncedAt ? (
                    <RefreshCw />
                  ) : (
                    <CalendarCheck />
                  )}
                  {busyAction === "sync"
                    ? "Syncing…"
                    : googleConnection.lastSyncedAt
                      ? "Sync again"
                      : "Sync schedule"}
                </Button>
              </Tooltip>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              size="lg"
              disabled={busyAction !== null}
              onClick={handleConnect}
            >
              {busyAction === "connect" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <CalendarPlus />
              )}
              {busyAction === "connect"
                ? "Connecting in Google…"
                : "Connect Google Calendar"}
            </Button>
          </div>
        )}

        {syncResult && (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                Synchronized {syncResult.syncedEventsCount} recurring{" "}
                {syncResult.syncedEventsCount === 1 ? "event" : "events"}
              </p>
              <span className="text-xs text-muted-foreground">
                {syncResult.teachingStart} - {syncResult.teachingEnd} (
                {syncResult.timeZone})
              </span>
            </div>
            {syncResult.events.length > 0 && (
              <ul className="max-h-44 divide-y divide-border overflow-y-auto text-xs">
                {syncResult.events.map((event) => (
                  <li
                    key={event.slotGroupId}
                    className="flex flex-col gap-0.5 py-2"
                  >
                    <span className="font-semibold text-foreground">
                      {event.courseCode} — {event.courseName} ({event.slotType})
                    </span>
                    <span className="text-muted-foreground">
                      {DAY_LABEL[event.day]}{" "}
                      {formatClockRange(event.startTime, event.endTime)} · Room{" "}
                      {event.room}
                      {event.instructors.length > 0
                        ? ` · ${event.instructors.join(", ")}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Alert variant="success">
              {`Synchronized ${syncResult.syncedEventsCount} recurring weekly schedule events to Google Calendar.`}
            </Alert>
          </div>
        )}

        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}
      </div>
    </Dialog>
  );
}

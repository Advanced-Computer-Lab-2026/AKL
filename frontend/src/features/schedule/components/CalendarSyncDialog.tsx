import {
  CalendarCheck,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Unlink,
} from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { TextField } from "@/components/TextField";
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDateTime(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CalendarSyncDialog({
  open,
  onOpenChange,
  token,
  status,
  onStatusChange,
  syncDisabledReason,
}: CalendarSyncDialogProps) {
  const [gmailInput, setGmailInput] = React.useState("");
  const [emailError, setEmailError] = React.useState<string | null>(null);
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

  // Pre-fill textbox if previously connected or keep user's entered email
  React.useEffect(() => {
    if (googleConnection?.connectedEmail) {
      setGmailInput(googleConnection.connectedEmail);
    }
  }, [googleConnection?.connectedEmail]);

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

  const handleVerifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const trimmedEmail = gmailInput.trim().toLowerCase();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError("Enter a valid Gmail address to verify.");
      return;
    }

    setEmailError(null);
    setErrorMessage(null);
    setBusyAction("connect");

    // Open a brand-new tab synchronously on submit so browsers never block it or reuse a stale OAuth error tab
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
        trimmedEmail,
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
          : "Couldn't start the Google account verification.",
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
      overline={`Third-Party Calendar (${timezone})`}
      title="Synchronize Schedule"
    >
      <div className="flex flex-col gap-4">
        <Alert variant="info">
          Jadwal connects using Google sign-in and never requests or stores your
          calendar password.
        </Alert>

        {isGoogleConnected && googleConnection ? (
          <>
            <div className="flex flex-col items-start gap-1 rounded-xl border border-primary bg-secondary/40 px-3.5 py-3 text-left">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Google Calendar
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-passed px-2 py-0.5 text-xs font-medium text-passed-foreground">
                  <CheckCircle2 className="size-3" />
                  Verified
                </span>
              </div>
              <span className="text-sm font-medium text-foreground">
                {googleConnection.connectedEmail}
              </span>
              {googleConnection.lastSyncedAt && (
                <span className="text-xs text-muted-foreground">
                  Last synchronized:{" "}
                  {formatDateTime(googleConnection.lastSyncedAt)} (
                  {googleConnection.syncedEventsCount} recurring{" "}
                  {googleConnection.syncedEventsCount === 1
                    ? "event"
                    : "events"}
                  )
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border bg-muted/40 p-4">
              <Button
                size="lg"
                disabled={busyAction !== null}
                onClick={handleDisconnect}
                className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600/40"
              >
                {busyAction === "disconnect" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Unlink className="size-4" />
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
                  className="bg-green-600 text-white hover:bg-green-700 focus-visible:ring-green-600/40 aria-disabled:pointer-events-none aria-disabled:opacity-50"
                >
                  {busyAction === "sync" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : googleConnection.lastSyncedAt ? (
                    <RefreshCw className="size-4" />
                  ) : (
                    <CalendarCheck className="size-4" />
                  )}
                  {busyAction === "sync"
                    ? "Synchronizing…"
                    : googleConnection.lastSyncedAt
                      ? "Re-synchronize"
                      : "Sync Schedule"}
                </Button>
              </Tooltip>
            </div>
          </>
        ) : (
          <form
            onSubmit={handleVerifyAccount}
            noValidate
            className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4"
          >
            <TextField
              id="google-calendar-email"
              label="Gmail account"
              type="email"
              placeholder="name@gmail.com"
              autoComplete="email"
              value={gmailInput}
              disabled={busyAction !== null}
              error={emailError ?? undefined}
              onChange={(e) => {
                setGmailInput(e.target.value);
                if (emailError) setEmailError(null);
              }}
            />
            <div className="flex justify-end">
              <Button type="submit" size="lg" disabled={busyAction !== null}>
                {busyAction === "connect" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
                {busyAction === "connect"
                  ? "Verifying in Google…"
                  : "Verify Account"}
              </Button>
            </div>
          </form>
        )}

        {syncResult && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                Synchronized {syncResult.syncedEventsCount} recurring{" "}
                {syncResult.syncedEventsCount === 1 ? "event" : "events"}
              </p>
              <span className="text-xs text-muted-foreground">
                {syncResult.teachingStart} – {syncResult.teachingEnd} (
                {syncResult.timeZone})
              </span>
            </div>
            {syncResult.events.length > 0 && (
              <ul className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pt-1 text-xs">
                {syncResult.events.map((event) => (
                  <li
                    key={event.slotGroupId}
                    className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/30 px-2.5 py-2"
                  >
                    <span className="font-semibold text-foreground">
                      {event.courseCode} — {event.courseName} ({event.slotType})
                    </span>
                    <span className="text-muted-foreground">
                      {DAY_LABEL[event.day]} {event.startTime}–{event.endTime} ·
                      Room {event.room}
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

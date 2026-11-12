import {
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Unlink,
} from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Tooltip } from "@/components/Tooltip";
import { Button } from "@/components/ui/button";

import {
  disconnectCalendar,
  fetchCalendarOAuthUrl,
  syncScheduleToCalendar,
} from "../api";
import type {
  CalendarConnectionStatus,
  CalendarProvider,
  CalendarSyncResult,
} from "../types";
import { DAY_LABEL } from "../utils";

const PROVIDER_LABELS: Record<CalendarProvider, string> = {
  GOOGLE: "Google Calendar",
  MICROSOFT: "Microsoft Outlook Calendar",
};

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
  const [selectedProvider, setSelectedProvider] =
    React.useState<CalendarProvider>("GOOGLE");
  const [busyAction, setBusyAction] = React.useState<
    "connect" | "sync" | "disconnect" | null
  >(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [syncResult, setSyncResult] = React.useState<CalendarSyncResult | null>(
    null,
  );

  React.useEffect(() => {
    if (status?.provider) {
      setSelectedProvider(status.provider);
    }
  }, [status?.provider]);

  const activeConnection =
    status?.connections.find((c) => c.provider === selectedProvider) ?? null;
  const isProviderConnected = Boolean(activeConnection);

  const handleConnect = async () => {
    if (!token) return;
    setBusyAction("connect");
    setErrorMessage(null);
    try {
      const redirectUri = `${window.location.origin}${window.location.pathname}`;
      const { authorizationUrl } = await fetchCalendarOAuthUrl(
        token,
        selectedProvider,
        redirectUri,
      );
      window.location.assign(authorizationUrl);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't start the calendar OAuth connection.",
      );
      setBusyAction(null);
    }
  };

  const handleSync = async () => {
    if (!token || syncDisabledReason !== null) return;
    setBusyAction("sync");
    setErrorMessage(null);
    try {
      const result = await syncScheduleToCalendar(token, selectedProvider);
      setSyncResult(result);
      if (status) {
        const updatedConnections = status.connections.some(
          (c) => c.provider === result.provider,
        )
          ? status.connections.map((c) =>
              c.provider === result.provider
                ? {
                    ...c,
                    lastSyncedAt: result.lastSyncedAt,
                    syncedEventsCount: result.syncedEventsCount,
                  }
                : c,
            )
          : [
              ...status.connections,
              {
                provider: result.provider,
                connectedEmail: result.connectedEmail,
                lastSyncedAt: result.lastSyncedAt,
                lastSyncedTermId: null,
                syncedEventsCount: result.syncedEventsCount,
              },
            ];
        onStatusChange({
          ...status,
          connected: true,
          provider: result.provider,
          connectedEmail: result.connectedEmail,
          lastSyncedAt: result.lastSyncedAt,
          syncedEventsCount: result.syncedEventsCount,
          connections: updatedConnections,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't synchronize your schedule to the calendar.",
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
      const nextStatus = await disconnectCalendar(token, selectedProvider);
      onStatusChange(nextStatus);
      setSyncResult(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Couldn't disconnect the calendar account.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      overline="Third-Party Calendar (OAuth 2.0)"
      title="Synchronize Schedule"
      subtitle="Connect Google Calendar or Microsoft Outlook via OAuth 2.0 and create recurring weekly events for the teaching period in the university timezone (Africa/Cairo)."
    >
      <div className="flex flex-col gap-4">
        <Alert variant="info">
          Jadwal connects using OAuth 2.0 and never requests or stores your
          calendar password.
        </Alert>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">
            Calendar provider
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(["GOOGLE", "MICROSOFT"] as const).map((provider) => {
              const isSelected = selectedProvider === provider;
              const conn = status?.connections.find(
                (c) => c.provider === provider,
              );
              return (
                <button
                  key={provider}
                  type="button"
                  onClick={() => {
                    setSelectedProvider(provider);
                    setErrorMessage(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                    isSelected
                      ? "border-primary bg-secondary/40 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {PROVIDER_LABELS[provider]}
                    </span>
                    {conn && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-passed px-2 py-0.5 text-xs font-medium text-passed-foreground">
                        <CheckCircle2 className="size-3" />
                        Connected
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {conn?.connectedEmail
                      ? conn.connectedEmail
                      : "Not connected yet"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isProviderConnected && activeConnection ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {PROVIDER_LABELS[selectedProvider]}
                </p>
                {activeConnection.connectedEmail && (
                  <p className="text-xs text-muted-foreground">
                    Account: {activeConnection.connectedEmail}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Timezone: {status?.universityTimezone ?? "Africa/Cairo"}
                </p>
                {activeConnection.lastSyncedAt && (
                  <p className="text-xs text-muted-foreground">
                    Last synchronized:{" "}
                    {formatDateTime(activeConnection.lastSyncedAt)} (
                    {activeConnection.syncedEventsCount} recurring{" "}
                    {activeConnection.syncedEventsCount === 1
                      ? "event"
                      : "events"}
                    )
                  </p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={busyAction !== null}
                onClick={handleDisconnect}
              >
                {busyAction === "disconnect" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Unlink className="size-4" />
                )}
                Disconnect
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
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
                    <Loader2 className="size-4 animate-spin" />
                  ) : activeConnection.lastSyncedAt ? (
                    <RefreshCw className="size-4" />
                  ) : (
                    <CalendarCheck className="size-4" />
                  )}
                  {busyAction === "sync"
                    ? "Synchronizing…"
                    : activeConnection.lastSyncedAt
                      ? "Re-synchronize Schedule"
                      : "Synchronize Processed Schedule"}
                </Button>
              </Tooltip>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm text-muted-foreground">
              Authorize {PROVIDER_LABELS[selectedProvider]} with OAuth 2.0 to
              synchronize your processed course schedule.
            </p>
            <div className="flex justify-end">
              <Button
                size="lg"
                disabled={busyAction !== null}
                onClick={handleConnect}
              >
                {busyAction === "connect" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CalendarPlus className="size-4" />
                )}
                {busyAction === "connect"
                  ? "Redirecting…"
                  : `Connect ${PROVIDER_LABELS[selectedProvider]}`}
              </Button>
            </div>
          </div>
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
              {`Synchronized ${syncResult.syncedEventsCount} recurring weekly schedule events to ${PROVIDER_LABELS[syncResult.provider]}.`}
            </Alert>
          </div>
        )}

        {errorMessage && <Alert variant="error">{errorMessage}</Alert>}
      </div>
    </Dialog>
  );
}

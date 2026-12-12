import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { formatDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import {
  cancelRoomRequest,
  type RoomRequestRow,
  type RoomRequestStatus,
} from "../api";
import { REASON_LABEL, ROOM_TYPE_LABEL, whenLabel } from "../labels";
import { RoomRequestStatusPill } from "./RoomRequestStatusPill";

type Filter = "ALL" | Extract<RoomRequestStatus, "PENDING" | "APPROVED" | "REJECTED">;

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
];

interface MyRoomRequestsProps {
  requests: readonly RoomRequestRow[];
  includesEarlierWeeks: boolean;
  onToggleEarlier: () => void;
  onChanged: () => void;
}

/** The student's requests with a status filter; a pending one can be cancelled. */
export function MyRoomRequests({
  requests,
  includesEarlierWeeks,
  onToggleEarlier,
  onChanged,
}: MyRoomRequestsProps) {
  const { token } = useAuth();
  const [filter, setFilter] = React.useState<Filter>("ALL");
  const [cancelling, setCancelling] = React.useState<RoomRequestRow | null>(null);
  const { isSaving, error, submit, reset } = useFormSubmit();

  const shown =
    filter === "ALL" ? requests : requests.filter((r) => r.status === filter);
  const countOf = (value: Filter) =>
    value === "ALL"
      ? requests.length
      : requests.filter((r) => r.status === value).length;

  const confirmCancel = () => {
    if (!token || !cancelling) return;
    void submit(async () => {
      await cancelRoomRequest(token, cancelling.id);
      toast.success("Request cancelled.");
      setCancelling(null);
      onChanged();
    });
  };

  return (
    <ListPanel
      title="My requests"
      description={`${requests.length} ${requests.length === 1 ? "request" : "requests"}${includesEarlierWeeks ? "" : " this week"}`}
      aside={
        <Button variant="ghost" size="sm" onClick={onToggleEarlier}>
          {includesEarlierWeeks ? "This week only" : "Show earlier weeks"}
        </Button>
      }
      className="flex-1"
    >
      <div
        role="group"
        aria-label="Filter requests by status"
        className="flex flex-wrap gap-2 px-5 pb-3"
      >
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
              filter === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted",
            )}
          >
            {label}
            <span className="tabular-nums opacity-80">{countOf(value)}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <ListEmptyState
          size="section"
          message={
            requests.length === 0
              ? "You haven't asked for a room yet. Pick a room type and a free period to start."
              : "No request has this status."
          }
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {shown.map((request) => (
            <li key={request.id} className="flex flex-col gap-2 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {ROOM_TYPE_LABEL[request.roomType]}
                  </p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {whenLabel(request.day, request.start, request.end)}
                  </p>
                </div>
                <RoomRequestStatusPill status={request.status} />
              </div>
              <p className="text-sm">
                {REASON_LABEL[request.reason]}
                {request.note && (
                  <span className="text-muted-foreground"> · {request.note}</span>
                )}
              </p>
              {request.status === "APPROVED" && request.room && (
                <p className="rounded-control bg-course-1 px-3 py-2 text-sm font-semibold text-course-1-foreground">
                  Your room: {request.room.name}
                  {request.decisionNote && (
                    <span className="font-normal"> · {request.decisionNote}</span>
                  )}
                </p>
              )}
              {request.status === "REJECTED" && (
                <p className="rounded-control bg-failed-soft px-3 py-2 text-sm text-failed-soft-foreground">
                  {request.decisionNote}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Sent {formatDate(request.createdAt)}
                </p>
                {request.status === "PENDING" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      reset();
                      setCancelling(request);
                    }}
                  >
                    Cancel request
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(next) => {
          if (!next && !isSaving) setCancelling(null);
        }}
        title="Cancel this request?"
        description="The coordinator will no longer see it, and it stops counting towards your 3 requests this week."
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        isBusy={isSaving}
        error={error}
        onConfirm={confirmCancel}
      />
    </ListPanel>
  );
}

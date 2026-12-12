import * as React from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { formatDate } from "@/lib/dateTime";

import {
  decideRoomRequest,
  fetchRoomsForRequest,
  type RoomRequestRow,
} from "../api";
import { REASON_LABEL, ROOM_TYPE_LABEL, whenLabel } from "../labels";
import { RoomRequestStatusPill } from "./RoomRequestStatusPill";

type Outcome = "APPROVED" | "REJECTED";

interface RoomRequestDialogProps {
  row: RoomRequestRow | null;
  onClose: () => void;
  onDecided: () => void;
}

/** The rooms of the requested type that are free then; the coordinator picks one for the student. */
function RoomChoice({
  requestId,
  value,
  onChange,
  error,
}: {
  requestId: string;
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  const rooms = useApiResource(fetchRoomsForRequest, requestId);
  if (rooms.state.status === "loading") {
    return <p className="text-sm text-muted-foreground">Loading free rooms…</p>;
  }
  if (rooms.state.status === "error") {
    return <Alert>{rooms.state.message}</Alert>;
  }
  const { rooms: list } = rooms.state.data;
  if (list.length === 0) {
    return (
      <p className="rounded-control bg-failed-soft px-3 py-2 text-sm text-failed-soft-foreground">
        No room of this type is free then, so this request can only be rejected.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <SelectField
        id="room-request-room"
        label="Room for the student"
        required
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          Choose a room
        </option>
        {list.map((room) => (
          <option key={room.id} value={room.id} disabled={room.remaining < 1}>
            {room.name} · {room.used} of {room.capacity} taken
            {room.remaining < 1 ? " (full)" : ""}
          </option>
        ))}
      </SelectField>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** One request's details and, while it is pending, the decision: a room for the student, or a rejection note. */
export function RoomRequestDialog({
  row,
  onClose,
  onDecided,
}: RoomRequestDialogProps) {
  const { token } = useAuth();
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [roomId, setRoomId] = React.useState("");
  const [roomError, setRoomError] = React.useState<string>();
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const { isSaving, error, submit } = useFormSubmit();

  const decide = (next: Outcome) => {
    if (!token || !row) return;
    setOutcome(next);
    if (next === "REJECTED" && !note.trim()) {
      setNoteError("You must provide a reason so the student knows what to do next.");
      return;
    }
    if (next === "APPROVED" && !roomId) {
      setRoomError("Choose a room for the student.");
      return;
    }
    void submit(async () => {
      const result = await decideRoomRequest(token, row.id, {
        outcome: next,
        roomId: next === "APPROVED" ? roomId : undefined,
        note: note.trim(),
      });
      const full = result.autoRejected.length;
      toast.success(
        next === "APPROVED"
          ? full > 0
            ? `Room given. That was the last place, so ${full} other pending ${full === 1 ? "request was" : "requests were"} rejected.`
            : "Room given. The student has been notified."
          : "Request rejected. The student has been notified.",
      );
      onDecided();
    });
  };

  const isPending = row?.status === "PENDING";
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(next) => {
        if (!next && !isSaving) onClose();
      }}
      title={isPending ? "Review room request" : "Room request"}
      subtitle={row?.student?.fullName}
    >
      {row && (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Room type</dt>
              <dd className="text-muted-foreground">
                {ROOM_TYPE_LABEL[row.roomType]}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Status</dt>
              <dd className="mt-0.5">
                <RoomRequestStatusPill status={row.status} />
              </dd>
            </div>
            <div>
              <dt className="font-semibold">When</dt>
              <dd className="text-muted-foreground tabular-nums">
                {whenLabel(row.day, row.start, row.end)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Sent</dt>
              <dd className="text-muted-foreground tabular-nums">
                {formatDate(row.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Reason</dt>
              <dd className="text-muted-foreground">
                {REASON_LABEL[row.reason]}
              </dd>
            </div>
            {row.capacity && (
              <div>
                <dt className="font-semibold">Space left then</dt>
                <dd className="text-muted-foreground tabular-nums">
                  {row.capacity.total === 0
                    ? "No room of this type is free"
                    : `${row.capacity.remaining} of ${row.capacity.total} left`}
                </dd>
              </div>
            )}
            {row.note && (
              <div className="sm:col-span-2">
                <dt className="font-semibold">Note</dt>
                <dd className="whitespace-pre-line text-muted-foreground">
                  {row.note}
                </dd>
              </div>
            )}
            {!isPending && (
              <div className="sm:col-span-2">
                <dt className="font-semibold">
                  Response
                  {row.decidedAt ? `, ${formatDate(row.decidedAt)}` : ""}
                  {row.autoRejected
                    ? " by the system"
                    : row.decidedBy
                      ? ` by ${row.decidedBy}`
                      : ""}
                </dt>
                <dd className="text-muted-foreground">
                  {row.room && `Room ${row.room.name}. `}
                  {row.decisionNote || (row.room ? "" : "No note.")}
                </dd>
              </div>
            )}
          </dl>

          {isPending && (
            <>
              <RoomChoice
                requestId={row.id}
                value={roomId}
                error={roomError}
                onChange={(id) => {
                  setRoomId(id);
                  setRoomError(undefined);
                }}
              />
              <TextAreaField
                id="room-request-note"
                label="Note for the student (required to reject)"
                value={note}
                maxLength={1000}
                rows={3}
                error={noteError}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (noteError) setNoteError(undefined);
                }}
              />
              <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  variant="destructive"
                  disabled={isSaving}
                  onClick={() => decide("REJECTED")}
                >
                  <X data-icon="inline-start" aria-hidden="true" />
                  {isSaving && outcome === "REJECTED" ? "Working…" : "Reject"}
                </Button>
                <Button
                  variant="approve"
                  disabled={isSaving}
                  onClick={() => decide("APPROVED")}
                >
                  <Check data-icon="inline-start" aria-hidden="true" />
                  {isSaving && outcome === "APPROVED" ? "Working…" : "Give room"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

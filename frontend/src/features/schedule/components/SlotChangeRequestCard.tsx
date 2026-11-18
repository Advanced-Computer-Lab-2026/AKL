import type { ReactNode } from "react";

import { StatusPill } from "@/components/StatusPill";

import type {
  RequestSlot,
  SlotChangeRequest,
  SlotChangeStatus,
} from "../types";

const STATUSES = {
  PENDING: { label: "Pending", tone: "active" },
  APPROVED: { label: "Approved", tone: "on" },
  REJECTED: { label: "Rejected", tone: "off" },
  WITHDRAWN: { label: "Withdrawn", tone: "muted" },
} as const satisfies Record<SlotChangeStatus, { label: string; tone: string }>;

function slotLabel(slot: RequestSlot | null | undefined) {
  if (!slot) return "Slot no longer available";
  const day = slot.day.charAt(0) + slot.day.slice(1).toLowerCase();
  return `Group ${slot.groupNumber} · ${day}, ${slot.startTime}–${slot.endTime} · ${slot.room}`;
}

interface SlotChangeRequestCardProps {
  request: SlotChangeRequest;
  children?: ReactNode;
}

/** A submitted request with its current status, response, and slot details. */
export function SlotChangeRequestCard({
  request,
  children,
}: SlotChangeRequestCardProps) {
  const status = STATUSES[request.status];
  const component =
    request.componentType.charAt(0) +
    request.componentType.slice(1).toLowerCase();
  const submitted = new Date(request.createdAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <article className="@container min-w-0 rounded-xl border border-border p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">
            {request.course?.code ?? "Course unavailable"}
            {request.course?.name && ` · ${request.course.name}`}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {component} · Submitted{" "}
            <time dateTime={request.createdAt}>{submitted}</time>
          </p>
        </div>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </header>
      <dl className="mt-4 grid gap-4 text-sm @lg:grid-cols-2">
        <div>
          <dt className="font-semibold">Current assigned slot</dt>
          <dd className="mt-1 text-muted-foreground">
            {slotLabel(request.currentSlot)}
          </dd>
        </div>
        {request.requestedSlot && (
          <div>
            <dt className="font-semibold">Requested slot</dt>
            <dd className="mt-1 text-muted-foreground">
              {slotLabel(request.requestedSlot)}
            </dd>
          </div>
        )}
        {request.status === "APPROVED" && (
          <div>
            <dt className="font-semibold">Approved replacement slot</dt>
            <dd className="mt-1 text-muted-foreground">
              {slotLabel(request.replacementSlot)}
            </dd>
          </div>
        )}
        {request.preferenceNote && (
          <div className="@lg:col-span-2">
            <dt className="font-semibold">Preference note</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">
              {request.preferenceNote}
            </dd>
          </div>
        )}
        {request.response && (
          <div className="rounded-lg bg-muted p-3 @lg:col-span-2">
            <dt className="font-semibold">Advisor / Coordinator response</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">
              {request.response}
            </dd>
          </div>
        )}
      </dl>
      {children && (
        <div className="mt-4 flex flex-col items-start gap-3">{children}</div>
      )}
    </article>
  );
}

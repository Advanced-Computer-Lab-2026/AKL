import { Check, X } from "lucide-react";

import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dateTime";

import { studentLine } from "../labels";
import type { TutorApplicationRow } from "../types";
import { PeerAvatar } from "./PeerAvatar";

interface TutorRequestCardProps {
  request: TutorApplicationRow;
  isBusy: boolean;
  onApprove: () => void;
  onReject: () => void;
}

const STATUS = {
  PENDING: { label: "Waiting", tone: "default" },
  APPROVED: { label: "Approved", tone: "on" },
  REJECTED: { label: "Not approved", tone: "off" },
} as const;

/** One part of the request, as the student wrote it. */
function Answer({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-0.5 text-sm whitespace-pre-line text-muted-foreground">{text}</dd>
    </div>
  );
}

/** A student's request to tutor a course: who, their record in it, their answers and the decision. */
export function TutorRequestCard({ request, isBusy, onApprove, onReject }: TutorRequestCardProps) {
  const { student, course } = request;
  const status = STATUS[request.status];
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 motion-safe:animate-row-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PeerAvatar fullName={student.fullName} />
          <div className="min-w-0">
            <p className="font-semibold">
              {student.fullName}
              {!student.isActive && <span className="font-normal text-muted-foreground"> (deactivated)</span>}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {[student.studentId, studentLine(student), student.gpa ? `GPA ${student.gpa.toFixed(2)}` : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {request.isPaused && <StatusPill tone="muted">Paused by the tutor</StatusPill>}
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-heading text-lg leading-snug font-semibold">
          <span className="tabular-nums">{course.code}</span> · {course.name}
        </span>
        <span className="text-sm text-muted-foreground">
          Grade <span className="font-semibold text-foreground">{request.grade ?? "not recorded"}</span>
          {" · "}sent <span className="tabular-nums">{formatDate(request.submittedAt)}</span>
        </span>
      </div>

      <dl className="flex flex-col gap-3">
        <Answer label="Why they're a good fit" text={request.qualifications || "Not given (approved before requests had this question)."} />
        {request.experience && <Answer label="Experience helping others" text={request.experience} />}
        <Answer label="What students will read" text={request.description} />
      </dl>

      {request.review && (
        <p className="rounded-large bg-muted px-3 py-2.5 text-sm">
          <span className="font-semibold">
            {request.status === "REJECTED" ? "Not approved" : "Approved"}
            {request.review.by ? ` by ${request.review.by}` : ""}, {formatDate(request.review.at)}
          </span>
          {request.review.note && <span className="block whitespace-pre-line">{request.review.note}</span>}
        </p>
      )}

      {request.status === "PENDING" && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button size="lg" variant="outline" disabled={isBusy} onClick={onReject} className="text-destructive">
            <X aria-hidden="true" />
            Reject
          </Button>
          <Button size="lg" disabled={isBusy} onClick={onApprove}>
            <Check aria-hidden="true" />
            Approve
          </Button>
        </div>
      )}
    </li>
  );
}

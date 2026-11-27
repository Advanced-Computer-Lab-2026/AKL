import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { decideMandatoryRemoval } from "../api";
import type { MandatoryCourse } from "../types";
import {
  REMOVAL_REASON_LABEL,
  RemovalRequestDialog,
} from "./RemovalRequestDialog";

interface RemovalCellProps {
  studentId: string;
  course: MandatoryCourse;
  /** Only the student's assigned advisor may request (or resubmit) a removal. */
  canRequest: boolean;
  /** Reloads the list after a request or a decision. */
  onChanged: () => void;
}

/** A course's removal state: advisors request it, coordinators decide a pending one. */
export function RemovalCell({
  studentId,
  course,
  canRequest,
  onChanged,
}: RemovalCellProps) {
  const { token, user } = useAuth();
  const { isSaving, error, submit } = useFormSubmit();
  const [isOpen, setIsOpen] = React.useState(false);
  const request = course.removalRequest;

  const decide = (decision: "APPROVED" | "REJECTED") => {
    if (!token || !request) return;
    void submit(async () => {
      try {
        await decideMandatoryRemoval(token, studentId, request.id, decision);
      } catch (caught) {
        toast.error(
          caught instanceof Error
            ? caught.message
            : "Could not save the decision.",
        );
        throw caught;
      }
      toast.success(
        decision === "APPROVED" ? "Removal approved." : "Removal rejected.",
      );
      onChanged();
    });
  };

  if (request?.status === "PENDING") {
    return (
      <div className="flex flex-col items-start gap-2 md:items-center">
        <span className="text-sm">
          Removal pending: {REMOVAL_REASON_LABEL[request.reason]}
        </span>
        {error && (
          <span role="alert" className="text-xs text-destructive">
            {error}
          </span>
        )}
        {user?.role === "COORDINATOR" && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="approve"
              disabled={isSaving}
              onClick={() => decide("APPROVED")}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={isSaving}
              onClick={() => decide("REJECTED")}
            >
              Reject
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 md:items-center">
      {request?.status === "REJECTED" && (
        <span className="text-sm text-muted-foreground">
          Last request rejected
        </span>
      )}
      {user?.role === "ADVISOR" && !canRequest && (
        <span className="text-xs text-muted-foreground">
          Assigned advisor only
        </span>
      )}
      {user?.role === "ADVISOR" && canRequest && (
        <>
          <Button size="lg" onClick={() => setIsOpen(true)}>
            {request?.status === "REJECTED"
              ? "Resubmit request"
              : "Request removal"}
            <span className="sr-only"> for {course.courseCode}</span>
          </Button>
          <RemovalRequestDialog
            key={course.courseId}
            studentId={studentId}
            course={course}
            rejectedReason={
              request?.status === "REJECTED" ? request.reason : undefined
            }
            open={isOpen}
            onOpenChange={setIsOpen}
            onRequested={onChanged}
          />
        </>
      )}
    </div>
  );
}

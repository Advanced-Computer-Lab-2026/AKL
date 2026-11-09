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
  /** Reloads the list after a request or a decision. */
  onChanged: () => void;
}

/** A course's removal state: advisors request it, coordinators decide a pending one. */
export function RemovalCell({ studentId, course, onChanged }: RemovalCellProps) {
  const { token, user } = useAuth();
  const { isSaving, submit } = useFormSubmit();
  const [isOpen, setIsOpen] = React.useState(false);
  const request = course.removalRequest;

  const decide = (decision: "APPROVED" | "REJECTED") => {
    if (!token || !request) return;
    void submit(async () => {
      try {
        await decideMandatoryRemoval(token, studentId, request.id, decision);
      } catch (caught) {
        toast.error(
          caught instanceof Error ? caught.message : "Could not save the decision.",
        );
        return;
      }
      toast.success(
        decision === "APPROVED" ? "Removal approved." : "Removal rejected.",
      );
      onChanged();
    });
  };

  if (request?.status === "PENDING") {
    return (
      <div className="flex flex-col items-start gap-2">
        <span className="text-sm">
          Removal pending: {REMOVAL_REASON_LABEL[request.reason]}
        </span>
        {user?.role === "COORDINATOR" && (
          <div className="flex gap-2">
            <Button size="sm" disabled={isSaving} onClick={() => decide("APPROVED")}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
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
    <div className="flex flex-col items-start gap-2">
      {request?.status === "REJECTED" && (
        <span className="text-sm text-muted-foreground">
          Last request rejected
        </span>
      )}
      {user?.role === "ADVISOR" && (
        <>
          <Button size="sm" variant="outline" onClick={() => setIsOpen(true)}>
            Request removal
          </Button>
          <RemovalRequestDialog
            key={course.courseId}
            studentId={studentId}
            course={course}
            open={isOpen}
            onOpenChange={setIsOpen}
            onRequested={onChanged}
          />
        </>
      )}
    </div>
  );
}

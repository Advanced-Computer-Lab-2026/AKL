import * as React from "react";
import { Link, useLocation } from "react-router";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import type { MandatoryCourse } from "../types";
import {
  REMOVAL_REASON_LABEL,
  RemovalRequestDialog,
} from "./RemovalRequestDialog";

interface RemovalCellProps {
  studentId: string;
  /** GUC student ID, to find the request on the removal requests page. */
  gucId: string;
  course: MandatoryCourse;
  /** Only the student's assigned advisor may request (or resubmit) a removal. */
  canRequest: boolean;
  /** Reloads the list after a request. */
  onChanged: () => void;
}

/** A course's removal state: advisors request it, coordinators go review a pending one. */
export function RemovalCell({
  studentId,
  gucId,
  course,
  canRequest,
  onChanged,
}: RemovalCellProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);
  const request = course.removalRequest;

  if (request?.status === "PENDING") {
    return (
      <div className="flex flex-col items-start gap-2 md:items-center">
        {user?.role !== "COORDINATOR" ? (
          <span className="text-sm">
            Removal pending: {REMOVAL_REASON_LABEL[request.reason]}
          </span>
        ) : (
          <Button
            size="sm"
            nativeButton={false}
            render={
              <Link
                to={`/coordinator/removal-requests?${new URLSearchParams({ q: gucId })}`}
                // Only this link sets `from`, so only then does the page show Back.
                state={{ from: location.pathname + location.search }}
              />
            }
          >
            Review request
            <span className="sr-only"> for {course.courseCode}</span>
          </Button>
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

import * as React from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { extraHoursRequestPath } from "@/lib/routes";

import { fetchExtraHoursRequests, getOptions } from "../api";

const DRAFT_STATUSES = new Set(["DRAFT", "REOPENED"]);

/**
 * #83: opens the advisor's extra-hours request for a student, but first
 * checks the reasons it can't be made (no draft, on probation, a request
 * already open) and shows the reason as a toast instead of opening the page.
 */
export function RequestExtraHoursButton({ studentId }: { studentId: string }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = React.useState(false);

  const open = async () => {
    if (!token || isChecking) return;
    setIsChecking(true);
    try {
      const [options, pending] = await Promise.all([
        getOptions(token, studentId),
        fetchExtraHoursRequests(
          token,
          `student=${encodeURIComponent(studentId)}&decision=PENDING&limit=1`,
        ),
      ]);
      const name = options.student.fullName;
      if (
        !options.schedule ||
        !DRAFT_STATUSES.has(options.schedule.workflowStatus)
      ) {
        toast.warning(
          `Extra hours are requested for a draft schedule. Create or reopen ${name}'s draft first.`,
        );
      } else if (options.allowance.probation) {
        toast.warning(
          `${name} is on probation (or has a GPA of 3.7 or higher), so they can't receive extra hours.`,
        );
      } else if (pending.meta.total > 0) {
        toast.warning(
          `${name} already has an open extra-hours request. Only one can be open at a time.`,
        );
      } else {
        void navigate(extraHoursRequestPath(studentId));
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't check this student.",
      );
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <Button disabled={isChecking} onClick={() => void open()}>
      {isChecking && <Spinner />}
      Request extra hours
    </Button>
  );
}

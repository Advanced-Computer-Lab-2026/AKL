import * as React from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { extraHoursRequestPath } from "@/lib/routes";
import { cn } from "@/lib/utils";

import {
  fetchEligibleOfferings,
  fetchExtraHoursRequests,
  getOptions,
} from "../api";
import { nothingToRequest } from "../requestRules";

const DRAFT_STATUSES = new Set(["DRAFT", "REOPENED"]);

/**
 * #83: opens the advisor's extra-hours request for a student, but first
 * checks the reasons it can't be made (no draft, on probation, nothing that
 * fits the rules, a request already open) and shows the reason as a toast
 * instead of opening the page.
 */
export function RequestExtraHoursButton({
  studentId,
  isLarge = false,
}: {
  studentId: string;
  /** As big as the filter button beside a search box. */
  isLarge?: boolean;
}) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = React.useState(false);

  const open = async () => {
    if (!token || isChecking) return;
    setIsChecking(true);
    try {
      const [options, pending, eligible] = await Promise.all([
        getOptions(token, studentId),
        fetchExtraHoursRequests(
          token,
          `student=${encodeURIComponent(studentId)}&decision=PENDING&limit=1`,
        ),
        // Like the page: without it, every offering counts.
        fetchEligibleOfferings(token, studentId).catch(() => null),
      ]);
      const nothing = nothingToRequest(options, eligible);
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
      } else if (nothing) {
        toast.warning(nothing);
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
    <Button
      disabled={isChecking}
      onClick={() => void open()}
      className={cn(
        // rounded-2xl! wins over the button's own rounded-control, like the filter.
        isLarge && "h-14 gap-2 rounded-2xl! px-4 text-base font-semibold",
      )}
    >
      {isChecking && <Spinner />}
      Request extra hours
    </Button>
  );
}

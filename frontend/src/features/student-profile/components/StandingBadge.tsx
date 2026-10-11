import { TriangleAlert } from "lucide-react";

import type { StudentProfile } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

import { STANDING_LABEL } from "../labels";

interface StandingBadgeProps {
  standing: StudentProfile["academicStanding"];
}

export function StandingBadge({ standing }: StandingBadgeProps) {
  const isProbation = standing === "PROBATION";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
        isProbation
          ? "bg-pill-urgent text-pill-urgent-foreground"
          : "bg-pill text-pill-foreground",
      )}
    >
      {isProbation && <TriangleAlert aria-hidden="true" className="size-3.5" />}
      {STANDING_LABEL[standing]}
    </span>
  );
}

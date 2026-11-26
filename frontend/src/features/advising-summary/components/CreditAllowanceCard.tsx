import { ProgressBar } from "@/components/ProgressBar";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import type { CreditHours } from "../types";

interface CreditAllowanceCardProps {
  hours: CreditHours;
}

/** The allowance against the most a schedule may ever hold (Req 59). */
export function CreditAllowanceCard({ hours }: CreditAllowanceCardProps) {
  const { standard, allowed, probation, semester, maxHours } = hours;

  return (
    <SectionCard
      title="Credit-hour allowance"
      aside={
        hours.isReduced ? (
          <StatusPill tone="off">Probation</StatusPill>
        ) : undefined
      }
    >
      {allowed === null ? (
        <p className="text-muted-foreground">
          No allowance is defined for semester {semester}. The requirements set
          one from semester 3.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-4xl font-semibold tabular-nums">
              {allowed}
            </span>
            <span className="text-muted-foreground">hours / term</span>
          </p>
          <ProgressBar
            value={allowed}
            max={maxHours}
            label={`Allowance out of the ${maxHours}-hour maximum`}
            className="h-2"
          />
          <p className="text-sm text-muted-foreground">
            Standard for semester {semester}: {standard} hours.{" "}
            {probation &&
              `${
                probation.reason === "STANDING"
                  ? "Academic standing is probation"
                  : `GPA ${probation.gpa?.toFixed(2)} is at or above ${probation.threshold.toFixed(2)}`
              }: 25% fewer hours, rounded up. `}
            {hours.canReceiveExtraHours
              ? `Extra hours can be requested, up to ${maxHours} in total.`
              : "Probation students can't receive extra hours."}
          </p>
        </div>
      )}
    </SectionCard>
  );
}

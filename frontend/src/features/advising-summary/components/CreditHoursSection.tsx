import { StatusPill } from "@/components/StatusPill";

import type { CreditHours } from "../types";

interface CreditHoursSectionProps {
  hours: CreditHours;
}

/** The credit-hour allowance and how it was worked out (Req 59). */
export function CreditHoursSection({ hours }: CreditHoursSectionProps) {
  const { standard, allowed, probation } = hours;

  return (
    <section
      aria-labelledby="credit-hours-heading"
      className="flex flex-col gap-3 rounded-xl bg-muted px-4 py-4"
    >
      <h3
        id="credit-hours-heading"
        className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        Credit-hour allowance
      </h3>

      {allowed === null ? (
        <p>
          No allowance is defined for semester {hours.semester}. The
          requirements set one from semester 3.
        </p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl font-semibold tabular-nums">
              {allowed}
            </span>
            <span>hours per term</span>
            {hours.isReduced && <StatusPill tone="off">Probation</StatusPill>}
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            <li>
              Standard for semester {hours.semester}:{" "}
              <span className="font-semibold tabular-nums">
                {standard} hours
              </span>
              .
            </li>
            {probation && (
              <li>
                {probation.reason === "STANDING"
                  ? "Academic standing is probation"
                  : `GPA ${probation.gpa?.toFixed(2)} is at or above ${probation.threshold.toFixed(2)}`}
                : 25% fewer hours, rounded up.
              </li>
            )}
            <li>
              {hours.canReceiveExtraHours
                ? `Extra hours can be requested, up to ${hours.maxHours} hours in total.`
                : "Probation students can't receive extra hours."}
            </li>
          </ul>
        </>
      )}
    </section>
  );
}

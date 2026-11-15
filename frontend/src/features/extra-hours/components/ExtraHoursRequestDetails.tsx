import { Check } from "lucide-react";

import { DetailTile } from "@/components/DetailTile";
import { StatusPill } from "@/components/StatusPill";

import {
  DECISION_LABEL,
  SETTLEMENT_OPTION_LABEL,
  SETTLEMENT_STATUS_LABEL,
} from "../labels";
import { formatEgp, hourLimit, MAX_EXTRA_HOURS } from "../requestRules";
import type { ExtraHoursRequestRow } from "../types";

/** "12 Nov 2026" */
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** The rules the server checked when the request was submitted, as plain statements. */
function eligibilityChecks(request: ExtraHoursRequestRow) {
  const { standardAllowance, totalHours, graduatingWithinYear } = request;
  const limit = hourLimit(standardAllowance, graduatingWithinYear);
  return [
    "The student is not on probation.",
    `The schedule totals ${totalHours} h, above the ${standardAllowance} h allowance.`,
    graduatingWithinYear
      ? `${totalHours} h is within the ${limit} h limit for a student graduating within a year.`
      : `${totalHours} h is within the ${limit} h limit (the allowance plus ${MAX_EXTRA_HOURS} h).`,
  ];
}

interface ExtraHoursRequestDetailsProps {
  request: ExtraHoursRequestRow;
}

/**
 * #84: one request's student, advisor, courses and hours, eligibility checks,
 * itemized cost, decision, settlement and submission date.
 */
export function ExtraHoursRequestDetails({
  request,
}: ExtraHoursRequestDetailsProps) {
  const advisorNote = request.history.find(
    (entry) => entry.action === "SUBMITTED",
  )?.note;
  const isDecided = request.decision !== "PENDING";

  return (
    <div className="flex flex-col gap-6 text-sm">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DetailTile label="Advisor">
          {request.requestedBy?.fullName ?? "—"}
        </DetailTile>
        <DetailTile label="Submitted">
          {formatDate(request.createdAt)}
        </DetailTile>
        <DetailTile label="Settlement">
          {SETTLEMENT_STATUS_LABEL[request.settlementStatus]}
          {request.settlementOption !== "NONE" && (
            <span className="block text-sm text-muted-foreground">
              {SETTLEMENT_OPTION_LABEL[request.settlementOption]}
            </span>
          )}
        </DetailTile>
        <DetailTile label="Requested">
          {request.requestedHours} extra{" "}
          {request.requestedHours === 1 ? "hour" : "hours"}
        </DetailTile>
      </dl>

      {advisorNote && (
        <section aria-label="Advisor's note" className="flex flex-col gap-1">
          <h3 className="font-semibold">Advisor&apos;s note</h3>
          <p className="whitespace-pre-line">{advisorNote}</p>
        </section>
      )}

      <section aria-label="Courses and cost" className="flex flex-col gap-2">
        <h3 className="font-semibold">Courses and cost</h3>
        <ul className="flex flex-col gap-2">
          {request.items.map((item) => (
            <li
              key={item.course}
              className="flex items-start justify-between gap-3"
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{item.code}</span>
                  {item.repeated && (
                    <StatusPill tone="muted">Repeated</StatusPill>
                  )}
                </span>
                <span className="block text-muted-foreground">
                  {item.name} · {item.hours} h × {formatEgp(item.rateCents)}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                {formatEgp(item.amountCents)}
              </span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatEgp(request.amountCents)}</span>
        </p>
      </section>

      <section aria-label="Eligibility checks" className="flex flex-col gap-2">
        <h3 className="font-semibold">Eligibility checks</h3>
        <ul className="flex flex-col gap-1">
          {eligibilityChecks(request).map((check) => (
            <li key={check} className="flex items-start gap-2">
              <Check
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              {check}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Checked when the advisor submitted. Approving checks them again.
        </p>
      </section>

      {isDecided && (
        <section aria-label="Decision" className="flex flex-col gap-1">
          <h3 className="font-semibold">Decision</h3>
          <p>
            {DECISION_LABEL[request.decision]}
            {request.decisionBy && ` by ${request.decisionBy.fullName}`}
            {request.responseNote ? ":" : "."}
          </p>
          {request.responseNote && (
            <p className="whitespace-pre-line text-muted-foreground">
              {request.responseNote}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

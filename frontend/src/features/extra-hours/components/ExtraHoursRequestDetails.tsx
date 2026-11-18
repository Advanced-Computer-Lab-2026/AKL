import { Check } from "lucide-react";
import type * as React from "react";

import { StatusPill } from "@/components/StatusPill";

import { SETTLEMENT_OPTION_LABEL, SETTLEMENT_STATUS_LABEL } from "../labels";
import { formatEgp, hourLimit, MAX_EXTRA_HOURS } from "../requestRules";
import type { ExtraHoursRequestRow } from "../types";
import { RequestHistory } from "./RequestHistory";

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
  // An allowance of 0 means the student's bachelor project used it up.
  const hasBachelorProject = standardAllowance === 0;
  return [
    "Not on probation.",
    hasBachelorProject
      ? "The bachelor project uses the allowance, so every course is extra hours."
      : `${totalHours} h is above the ${standardAllowance} h allowance.`,
    graduatingWithinYear
      ? `${totalHours} h is within the ${limit} h limit (graduating within a year).`
      : hasBachelorProject
        ? `${totalHours} h is within the ${limit} h limit.`
        : `${totalHours} h is within the ${limit} h limit (allowance + ${MAX_EXTRA_HOURS} h).`,
  ];
}

function Fact({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

interface ExtraHoursRequestDetailsProps {
  request: ExtraHoursRequestRow;
  /** Shown under the eligibility checks, e.g. the coordinator's decision form. */
  aside?: React.ReactNode;
}

/**
 * #84: one request's advisor, courses and hours, eligibility checks, itemized
 * cost, decision, settlement and submission date, in two columns that fit a
 * dialog without scrolling.
 */
export function ExtraHoursRequestDetails({
  request,
  aside,
}: ExtraHoursRequestDetailsProps) {
  const advisorNote = request.history.find(
    (entry) => entry.action === "SUBMITTED",
  )?.note;
  const isDecided = request.decision !== "PENDING";
  // "Deferred to next installment" already names its method; paid ones don't.
  const showMethod =
    request.settlementOption !== "NONE" &&
    request.settlementOption !== "INSTALLMENT";

  return (
    <div className="grid grid-cols-1 gap-6 text-sm sm:grid-cols-2 sm:gap-8">
      <div className="flex flex-col gap-4 sm:gap-6">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Fact label="Advisor">{request.requestedBy?.fullName ?? "—"}</Fact>
          <Fact label="Submitted">{formatDate(request.createdAt)}</Fact>
          <Fact label="Settlement" className="col-span-2">
            {SETTLEMENT_STATUS_LABEL[request.settlementStatus]}
            {showMethod &&
              ` · ${SETTLEMENT_OPTION_LABEL[request.settlementOption]}`}
          </Fact>
        </dl>

        {/* Once decided, the history shows this note with the submission. */}
        {advisorNote && !isDecided && (
          <p className="whitespace-pre-line">
            <span className="font-semibold">Advisor&apos;s note: </span>
            {advisorNote}
          </p>
        )}

        <section aria-label="Courses and cost" className="flex flex-col gap-2">
          <h3 className="font-semibold">Courses and cost</h3>
          <ul className="flex flex-col gap-2">
            {request.items.map((item) => (
              <li key={item.course} className="flex flex-col">
                <span className="flex items-center justify-between gap-3">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{item.code}</span>
                    {item.repeated && (
                      <StatusPill tone="muted">Repeated</StatusPill>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatEgp(item.amountCents)}
                  </span>
                </span>
                <span className="truncate text-muted-foreground">
                  {item.hours} h × {formatEgp(item.rateCents)} · {item.name}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              {formatEgp(request.amountCents)}
            </span>
          </p>
        </section>
      </div>

      <div className="flex flex-col gap-4 sm:gap-6 sm:border-l sm:border-border sm:pl-8">
        <section
          aria-label="Eligibility checks"
          className="flex flex-col gap-2"
        >
          <h3 className="font-semibold">
            Eligibility checks{" "}
            <span className="text-xs font-normal text-muted-foreground">
              at submission
            </span>
          </h3>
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
        </section>

        {/* #95: once decided, the history shows the decision and everything after it. */}
        {isDecided && (
          <section aria-label="History" className="flex flex-col gap-2">
            <h3 className="font-semibold">History</h3>
            <RequestHistory request={request} />
          </section>
        )}

        {aside}
      </div>
    </div>
  );
}

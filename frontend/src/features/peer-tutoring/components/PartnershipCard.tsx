import { Mail } from "lucide-react";
import type * as React from "react";

import { StatusPill } from "@/components/StatusPill";
import { formatDate } from "@/lib/dateTime";

import { PARTNER_STATUS_LABEL, PARTNER_STATUS_TONE, studentLine } from "../labels";
import type { Partnership } from "../types";
import { CourseChip } from "./CourseChip";
import { PeerAvatar } from "./PeerAvatar";

interface PartnershipCardProps {
  partnership: Partnership;
  /** Accept / decline, cancel or end, depending on the list. */
  actions?: React.ReactNode;
}

/** A request or partnership: who, who explains what, the message and, once accepted, their email. */
export function PartnershipCard({ partnership, actions }: PartnershipCardProps) {
  const { partner } = partnership;
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 motion-safe:animate-row-in">
      <div className="flex items-start gap-3">
        <PeerAvatar fullName={partner.fullName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{partner.fullName}</p>
          <p className="text-xs text-muted-foreground">{studentLine(partner)}</p>
        </div>
        <StatusPill tone={PARTNER_STATUS_TONE[partnership.status]}>
          {PARTNER_STATUS_LABEL[partnership.status]}
        </StatusPill>
      </div>
      <dl className="grid gap-1.5 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <dt className="text-muted-foreground">You explain</dt>
          <dd>
            <CourseChip course={partnership.youExplain} />
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="text-muted-foreground">They explain</dt>
          <dd>
            <CourseChip course={partnership.theyExplain} />
          </dd>
        </div>
      </dl>
      {partnership.message && (
        <p className="rounded-large bg-muted px-3 py-2 text-sm text-pretty">“{partnership.message}”</p>
      )}
      {partner.email && (
        <a
          href={`mailto:${partner.email}`}
          className="inline-flex w-fit items-center gap-2 text-sm font-semibold underline decoration-dotted underline-offset-2 hover:decoration-solid"
        >
          <Mail aria-hidden="true" className="size-4" />
          {partner.email}
        </a>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {partnership.status === "ACCEPTED" && partnership.respondedAt
            ? `Partners since ${formatDate(partnership.respondedAt)}`
            : `${partnership.direction === "INCOMING" ? "Asked you" : "You asked"} on ${formatDate(partnership.createdAt)}`}
        </span>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}

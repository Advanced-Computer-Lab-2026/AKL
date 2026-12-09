import { ArrowLeftRight } from "lucide-react";

import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

import { studentLine } from "../labels";
import type { PartnerMatch } from "../types";
import { CourseChip } from "./CourseChip";
import { PeerAvatar } from "./PeerAvatar";

interface MatchCardProps {
  match: PartnerMatch;
  /** False when the student has nothing to offer yet. */
  canAsk: boolean;
  onAsk: () => void;
}

/** A suggested partner: what they can explain to you and what you can explain to them. */
export function MatchCard({ match, canAsk, onAsk }: MatchCardProps) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 motion-safe:animate-row-in">
      <div className="flex items-start gap-3">
        <PeerAvatar fullName={match.student.fullName} />
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-lg leading-snug font-semibold">{match.student.fullName}</h3>
          <p className="text-sm text-muted-foreground">{studentLine(match.student)}</p>
        </div>
        {match.isMutual && (
          <StatusPill tone="on" className="inline-flex items-center gap-1">
            <ArrowLeftRight aria-hidden="true" className="size-3.5" />
            Two-way match
          </StatusPill>
        )}
      </div>
      {match.bio && <p className="line-clamp-2 text-sm text-pretty">{match.bio}</p>}
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <dt className="mr-1 text-muted-foreground">Can explain to you</dt>
          {match.canHelpYou.map((course) => (
            <dd key={course.id}>
              <CourseChip course={course} />
            </dd>
          ))}
        </div>
        {match.youCanHelp.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <dt className="mr-1 text-muted-foreground">Wants help with</dt>
            {match.youCanHelp.map((course) => (
              <dd key={course.id}>
                <CourseChip course={course} />
              </dd>
            ))}
          </div>
        )}
      </dl>
      <div className="mt-auto flex justify-end border-t border-border pt-3">
        {match.openRequest ? (
          <StatusPill tone={match.openRequest.status === "ACCEPTED" ? "on" : "default"}>
            {match.openRequest.status === "ACCEPTED" ? "Already partners" : "Request open"}
          </StatusPill>
        ) : (
          <Button size="lg" variant="secondary" disabled={!canAsk} onClick={onAsk}>
            Ask to partner
          </Button>
        )}
      </div>
    </li>
  );
}

import { CalendarDays, GraduationCap, Trophy } from "lucide-react";
import { Link } from "react-router";

import { StatusPill } from "@/components/StatusPill";
import { peerTutorPath } from "@/lib/routes";

import { plural, studentLine } from "../labels";
import type { TutorOffer } from "../types";
import { CourseChip } from "./CourseChip";
import { PeerAvatar } from "./PeerAvatar";
import { StarRating } from "./StarRating";

interface TutorCardProps {
  offer: TutorOffer;
}

/** A tutor in the ranked list: who, which course, how they're rated, how active they are. */
export function TutorCard({ offer }: TutorCardProps) {
  const isTop = offer.courseRank?.rank === 1 && offer.rating.count > 0;
  return (
    <li className="relative flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 transition-colors duration-(--motion-fast) focus-within:border-ring hover:border-ring motion-safe:animate-row-in motion-reduce:transition-none">
      <div className="flex items-start gap-3">
        <PeerAvatar fullName={offer.tutor.fullName} />
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-lg leading-snug font-semibold">
            <Link
              to={peerTutorPath(offer.id)}
              className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {offer.tutor.fullName}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground">{studentLine(offer.tutor)}</p>
        </div>
        {isTop ? (
          <StatusPill tone="on" className="inline-flex items-center gap-1">
            <Trophy aria-hidden="true" className="size-3.5" />
            Top rated
          </StatusPill>
        ) : (
          offer.courseRank &&
          offer.courseRank.of > 1 && (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              #{offer.courseRank.rank} of {offer.courseRank.of}
            </span>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CourseChip course={offer.course} withName />
        {offer.grade && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <GraduationCap aria-hidden="true" className="size-3.5" />
            Got {offer.grade}
          </span>
        )}
      </div>

      <p className="line-clamp-3 text-sm text-pretty">{offer.description}</p>

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <StarRating value={offer.rating.average} />
          {offer.rating.count > 0 ? (
            <span className="tabular-nums">
              <span className="font-semibold text-foreground">{offer.rating.average?.toFixed(1)}</span> (
              {plural(offer.rating.count, "review")})
            </span>
          ) : (
            <span>New tutor</span>
          )}
        </span>
        <span className="tabular-nums">{plural(offer.sessionsHeld, "session")} held</span>
        {offer.upcomingSessions > 0 && (
          <span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            {offer.upcomingSessions} coming up
          </span>
        )}
      </div>
    </li>
  );
}

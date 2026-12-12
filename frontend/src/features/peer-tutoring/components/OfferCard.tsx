import { CalendarPlus, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { Link } from "react-router";

import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { peerTutorPath } from "@/lib/routes";

import { plural } from "../labels";
import type { PeerSession, TutorOffer } from "../types";
import { CourseSessionRow } from "./CourseSessionRow";
import { OfferRequestStatus } from "./OfferRequestStatus";
import { StarRating } from "./StarRating";

interface OfferCardProps {
  offer: TutorOffer;
  /** Its upcoming sessions, soonest first. */
  sessions: PeerSession[];
  isBusy: boolean;
  onSchedule: () => void;
  onEdit: () => void;
  onTogglePause: () => void;
  onRemove: () => void;
  onReapply: () => void;
}

/**
 * One course the student tutors or asked to tutor. Approved: how it's going, its upcoming sessions
 * and what they can do with it. Otherwise: where the request stands.
 */
export function OfferCard({
  offer,
  sessions,
  isBusy,
  onSchedule,
  onEdit,
  onTogglePause,
  onRemove,
  onReapply,
}: OfferCardProps) {
  const isApproved = offer.status === "ACTIVE" || offer.status === "PAUSED";
  const isPaused = offer.status === "PAUSED";
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 motion-safe:animate-row-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted-foreground tabular-nums">{offer.course.code}</p>
          <h3 className="font-heading text-lg leading-snug font-semibold">
            {isApproved ? (
              <Link to={peerTutorPath(offer.id)} className="underline-offset-2 hover:underline">
                {offer.course.name}
              </Link>
            ) : (
              offer.course.name
            )}
          </h3>
        </div>
        {offer.status === "PENDING" && <StatusPill>Waiting for approval</StatusPill>}
        {offer.status === "REJECTED" && <StatusPill tone="off">Not approved</StatusPill>}
        {isPaused && <StatusPill tone="muted">Paused</StatusPill>}
        {offer.status === "ACTIVE" && offer.courseRank && (
          <StatusPill tone={offer.courseRank.rank === 1 ? "on" : "default"}>
            #{offer.courseRank.rank} of {offer.courseRank.of}
          </StatusPill>
        )}
      </div>

      {!isApproved ? (
        <OfferRequestStatus offer={offer} isBusy={isBusy} onReapply={onReapply} onWithdraw={onRemove} />
      ) : (
        <>
          <p className="line-clamp-2 text-sm text-muted-foreground">{offer.description}</p>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Rating</dt>
              <dd className="flex items-center gap-1.5">
                <StarRating value={offer.rating.average} />
                <span className="tabular-nums">
                  {offer.rating.count
                    ? `${offer.rating.average?.toFixed(1)} (${offer.rating.count})`
                    : "No ratings"}
                </span>
              </dd>
            </div>
            <div className="flex gap-1">
              <dt className="text-muted-foreground">Held</dt>
              <dd className="tabular-nums">{plural(offer.sessionsHeld, "session")}</dd>
            </div>
          </dl>

          <section aria-label={`Upcoming ${offer.course.code} sessions`} className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold">
              Upcoming sessions <span className="font-normal text-muted-foreground tabular-nums">({sessions.length})</span>
            </h4>
            {sessions.length === 0 ? (
              <p className="rounded-large border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
                {isPaused
                  ? "Paused, so no new sessions. Resume to schedule one."
                  : "Nothing planned. Schedule a session and students taking the course can join."}
              </p>
            ) : (
              <ul className="-mx-3 flex flex-col">
                {sessions.map((session) => (
                  <CourseSessionRow key={session.id} session={session} />
                ))}
              </ul>
            )}
          </section>

          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            {!isPaused && (
              <Button size="lg" variant="secondary" onClick={onSchedule}>
                <CalendarPlus aria-hidden="true" />
                Schedule session
              </Button>
            )}
            <Button size="lg" variant="ghost" onClick={onEdit}>
              <Pencil aria-hidden="true" />
              Edit
            </Button>
            <Button size="lg" variant="ghost" disabled={isBusy} onClick={onTogglePause}>
              {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            {offer.canRemove && (
              <Button size="lg" variant="ghost" disabled={isBusy} onClick={onRemove} className="text-destructive">
                <Trash2 aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
        </>
      )}
    </li>
  );
}

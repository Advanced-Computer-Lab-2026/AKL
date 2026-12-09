import { CalendarPlus, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { Link } from "react-router";

import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { peerTutorPath } from "@/lib/routes";

import { plural } from "../labels";
import type { TutorOffer } from "../types";
import { StarRating } from "./StarRating";

interface OfferCardProps {
  offer: TutorOffer;
  isBusy: boolean;
  onSchedule: () => void;
  onEdit: () => void;
  onTogglePause: () => void;
  onRemove: () => void;
}

/** One course the student tutors, how it's going, and what they can do with it. */
export function OfferCard({ offer, isBusy, onSchedule, onEdit, onTogglePause, onRemove }: OfferCardProps) {
  const isPaused = offer.status === "PAUSED";
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4 motion-safe:animate-row-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted-foreground tabular-nums">{offer.course.code}</p>
          <h3 className="font-heading text-lg leading-snug font-semibold">
            <Link to={peerTutorPath(offer.id)} className="underline-offset-2 hover:underline">
              {offer.course.name}
            </Link>
          </h3>
        </div>
        {isPaused ? (
          <StatusPill tone="muted">Paused</StatusPill>
        ) : (
          offer.courseRank && (
            <StatusPill tone={offer.courseRank.rank === 1 ? "on" : "default"}>
              #{offer.courseRank.rank} of {offer.courseRank.of}
            </StatusPill>
          )
        )}
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">{offer.description}</p>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Rating</dt>
          <dd className="flex items-center gap-1.5">
            <StarRating value={offer.rating.average} />
            <span className="tabular-nums">
              {offer.rating.count ? `${offer.rating.average?.toFixed(1)} (${offer.rating.count})` : "No ratings"}
            </span>
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Held</dt>
          <dd className="tabular-nums">{plural(offer.sessionsHeld, "session")}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Coming up</dt>
          <dd className="tabular-nums">{offer.upcomingSessions}</dd>
        </div>
      </dl>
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
    </li>
  );
}

import * as React from "react";

import { Button } from "@/components/ui/button";

import { plural } from "../labels";
import type { MyPastSession } from "../types";
import { ReviewDialog } from "./ReviewDialog";
import { SessionCard } from "./SessionCard";
import { StarRating } from "./StarRating";

interface PastSessionRowProps {
  session: MyPastSession;
  onReviewed: () => void;
}

/** A finished session: attendees can rate it; its tutor sees how it was rated. */
export function PastSessionRow({ session, onReviewed }: PastSessionRowProps) {
  const [isRating, setIsRating] = React.useState(false);
  const summary = session.reviewSummary;

  const footer =
    session.role === "HOST" && summary ? (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <StarRating value={summary.average} />
        {summary.count
          ? `${summary.average?.toFixed(1)} from ${plural(summary.count, "rating")}`
          : `No ratings yet · ${plural(session.attendeeCount, "student")} attended`}
      </p>
    ) : session.myReview ? (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        You rated it <StarRating value={session.myReview.rating} />
      </p>
    ) : null;

  return (
    <>
      <SessionCard
        session={session}
        footer={footer}
        action={
          session.canReview && (
            <Button
              variant={session.myReview ? "outline" : "secondary"}
              size="lg"
              onClick={() => setIsRating(true)}
            >
              {session.myReview ? "Change rating" : "Rate session"}
            </Button>
          )
        }
      />
      {isRating && (
        <ReviewDialog
          open={isRating}
          onOpenChange={setIsRating}
          sessionId={session.id}
          sessionTitle={session.title}
          tutorName={session.tutor.fullName}
          current={session.myReview}
          onSaved={onReviewed}
        />
      )}
    </>
  );
}

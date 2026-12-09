import { Quote } from "lucide-react";

import { formatDate } from "@/lib/dateTime";

import type { TutorReview } from "../types";
import { StarRating } from "./StarRating";

interface ReviewListProps {
  reviews: TutorReview[];
}

/** The latest ratings, anonymous: stars, comment and date. */
export function ReviewList({ reviews }: ReviewListProps) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {reviews.map((review) => (
        <li key={review.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-3">
            <StarRating value={review.rating} />
            <span className="text-xs text-muted-foreground">{formatDate(review.createdAt)}</span>
          </div>
          {review.comment ? (
            <p className="flex gap-2 text-sm text-pretty">
              <Quote aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              {review.comment}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No comment.</p>
          )}
        </li>
      ))}
    </ul>
  );
}

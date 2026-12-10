import { plural } from "../labels";
import type { TutorDetail } from "../types";
import { StarRating } from "./StarRating";

interface RatingBreakdownProps {
  rating: TutorDetail["rating"];
  breakdown: TutorDetail["ratingBreakdown"];
}

/** The average in large type and a bar per star count, like a printed tally. */
export function RatingBreakdown({ rating, breakdown }: RatingBreakdownProps) {
  const max = Math.max(1, ...breakdown.map((row) => row.count));
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="flex shrink-0 flex-col items-start gap-1 sm:w-36">
        <span className="font-heading text-5xl leading-none font-semibold tabular-nums">
          {rating.average?.toFixed(1) ?? "–"}
        </span>
        <StarRating value={rating.average} size="md" />
        <span className="text-sm text-muted-foreground">
          {rating.count ? plural(rating.count, "rating") : "No ratings yet"}
        </span>
      </div>
      <dl className="flex flex-1 flex-col gap-1.5">
        {breakdown.map(({ stars, count }) => (
          <div key={stars} className="flex items-center gap-3 text-sm">
            <dt className="w-14 shrink-0 text-muted-foreground tabular-nums">{plural(stars, "star")}</dt>
            <dd className="flex flex-1 items-center gap-3">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-course-1 transition-[width] duration-(--motion-slow) motion-reduce:transition-none"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </span>
              <span className="w-6 text-right tabular-nums">{count}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

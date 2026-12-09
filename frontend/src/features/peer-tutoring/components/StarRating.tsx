import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

interface StarRatingProps {
  /** 0 to 5; null shows empty stars. */
  value: number | null;
  size?: "sm" | "md";
  className?: string;
}

const STARS = [1, 2, 3, 4, 5] as const;

/** Five stars filled up to `value` (partly, for averages like 4.3). */
export function StarRating({ value, size = "sm", className }: StarRatingProps) {
  const iconSize = size === "sm" ? "size-3.5" : "size-5";
  const label = value === null ? "No ratings yet" : `${value} out of 5 stars`;
  return (
    <span role="img" aria-label={label} className={cn("inline-flex items-center gap-0.5", className)}>
      {STARS.map((star) => {
        const fill = value === null ? 0 : Math.min(1, Math.max(0, value - (star - 1)));
        return (
          <span key={star} aria-hidden="true" className={cn("relative inline-block", iconSize)}>
            <Star className={cn("absolute inset-0 text-foreground/25", iconSize)} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn("fill-chart-3 text-chart-3", iconSize)} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

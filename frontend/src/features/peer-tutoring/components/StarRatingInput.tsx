import { Star } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

interface StarRatingInputProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
}

const STARS = [1, 2, 3, 4, 5] as const;
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"] as const;

/** Choose 1 to 5 stars: a radio group, so arrow keys move between stars. */
export function StarRatingInput({ id, label, value, onChange, error }: StarRatingInputProps) {
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange(Math.min(5, value + 1));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange(Math.max(1, value - 1));
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-semibold">
        {label}
        <span aria-hidden="true" className="ml-0.5 text-destructive">
          *
        </span>
      </span>
      <div className="flex items-center gap-3">
        <div
          role="radiogroup"
          aria-labelledby={`${id}-label`}
          aria-describedby={error ? `${id}-error` : undefined}
          className="flex gap-1"
          onKeyDown={handleKeyDown}
        >
          {STARS.map((star) => (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} ${star === 1 ? "star" : "stars"}, ${WORDS[star]}`}
              tabIndex={value === star || (value === 0 && star === 1) ? 0 : -1}
              onClick={() => onChange(star)}
              className="rounded-control p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Star
                aria-hidden="true"
                className={cn(
                  "size-8 transition-colors motion-reduce:transition-none",
                  star <= value ? "fill-chart-3 text-chart-3" : "text-foreground/30",
                )}
              />
            </button>
          ))}
        </div>
        <span aria-live="polite" className="text-sm text-muted-foreground">
          {WORDS[value] ?? ""}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

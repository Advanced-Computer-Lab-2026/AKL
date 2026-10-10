import { cn } from "@/lib/utils";

interface DiamondMarkProps {
  className?: string;
}

/**
 * The diamond from the Jadwal logo (the jeem dot), in the palette's logo-dot
 * colour. A quiet brand mark for empty states; decorative only.
 */
export function DiamondMark({ className }: DiamondMarkProps) {
  return (
    <svg
      viewBox="15 82 26 28"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
    >
      <polygon points="28,82 41,96 28,110 15,96" fill="var(--logo-dot)" />
    </svg>
  );
}

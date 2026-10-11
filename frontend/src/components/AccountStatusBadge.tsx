import { cn } from "@/lib/utils";

interface AccountStatusBadgeProps {
  isActive: boolean;
}

/**
 * A student's account state, as a pill the same shape as the workflow status:
 * the palette's sage green for Active and its brick red for Inactive. The word
 * is always written out; the colour only adds a quick cue.
 */
export function AccountStatusBadge({ isActive }: AccountStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap",
        isActive
          ? "bg-course-1 text-course-1-foreground"
          : "bg-failed text-failed-foreground",
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

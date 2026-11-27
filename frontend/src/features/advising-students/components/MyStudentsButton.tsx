import { UserRound } from "lucide-react";

import { ACTION_BUTTON_CLASS } from "@/components/actionButtonStyles";
import { cn } from "@/lib/utils";

interface MyStudentsButtonProps {
  /** True while the advisor filter is set exclusively to "me". */
  isActive: boolean;
  /** How many of the logged-in advisor's own students there are. */
  count: number | null;
  onToggle: () => void;
}

/**
 * Quick filter: shows only the logged-in advisor's students.
 * Lighter when active (only my students shown), darker when unselected or
 * when other advisor filters are active.
 */
export function MyStudentsButton({
  isActive,
  count,
  onToggle,
}: MyStudentsButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onToggle}
      className={cn(
        ACTION_BUTTON_CLASS,
        "cursor-pointer border-2 transition-colors duration-150",
        isActive
          ? "border-[var(--brand-sage)] bg-[var(--brand-pale-sage)] text-[var(--brand-espresso)] shadow-sm hover:brightness-95"
          : "border-transparent bg-[var(--brand-espresso)] text-[var(--brand-cream)] hover:bg-[var(--brand-card-brown)] dark:border-border dark:bg-[var(--brand-deep-brown)] dark:hover:bg-[var(--brand-card-brown)]",
      )}
    >
      <UserRound aria-hidden="true" className="size-4" />
      My students
      {count !== null && <span className="tabular-nums">({count})</span>}
    </button>
  );
}

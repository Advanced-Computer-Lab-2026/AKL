import { UserRound } from "lucide-react";

import {
  ACTION_BUTTON_CLASS,
  ACTION_BUTTON_IDLE_CLASS,
  ACTION_BUTTON_ON_CLASS,
} from "@/components/actionButtonStyles";
import { cn } from "@/lib/utils";

interface MyStudentsButtonProps {
  /** True while the advisor filter is set to "me". */
  isActive: boolean;
  /** How many of the logged-in advisor's own students there are. */
  count: number | null;
  onToggle: () => void;
}

/** Quick filter: shows only the logged-in advisor's students; click again to clear. */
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
        isActive ? ACTION_BUTTON_ON_CLASS : ACTION_BUTTON_IDLE_CLASS,
      )}
    >
      <UserRound aria-hidden="true" className="size-4" />
      My students
      {count !== null && <span className="tabular-nums">({count})</span>}
    </button>
  );
}

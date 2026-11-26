import { cn } from "@/lib/utils";

interface SegmentButtonProps {
  isSelected: boolean;
  isDisabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}

/** One half of a two-way segmented control. */
export function SegmentButton({
  isSelected,
  isDisabled,
  onClick,
  children,
}: SegmentButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      disabled={isDisabled}
      title={isDisabled ? "Not available yet" : undefined}
      onClick={onClick}
      className={cn(
        "h-10 flex-1 rounded-container text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed",
        isSelected && "bg-primary text-primary-foreground",
      )}
    >
      {children}
    </button>
  );
}

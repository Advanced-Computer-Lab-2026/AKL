import { cn } from "@/lib/utils";

interface SlotChoiceProps {
  isChecked: boolean;
  /** A group that is full or clashes can't be chosen. */
  isDisabled: boolean;
  /** Names the option for screen readers. */
  label: string;
  onSelect: () => void;
}

/**
 * One option of the comparison's radio group. It is a button with the radio
 * role rather than a native radio: the list renders every row twice (table and
 * phone card), and two native radios of one name would fight over the checked one.
 */
export function SlotChoice({
  isChecked,
  isDisabled,
  label,
  onSelect,
}: SlotChoiceProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isChecked}
      aria-label={label}
      disabled={isDisabled}
      onClick={onSelect}
      className={cn(
        "grid size-5 place-items-center rounded-full border bg-card outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none",
        isChecked
          ? "border-primary"
          : "border-muted-foreground hover:border-primary",
      )}
    >
      {isChecked && <span className="size-2.5 rounded-full bg-primary" />}
    </button>
  );
}

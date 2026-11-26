import { cn } from "@/lib/utils";

interface SwitchRowProps {
  label: string;
  isOn?: boolean;
  /** Without it the setting doesn't exist yet: shown off and disabled. */
  onToggle?: () => void;
}

export function SwitchRow({ label, isOn = false, onToggle }: SwitchRowProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex-1 text-sm">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={label}
        disabled={!onToggle}
        title={onToggle ? undefined : "Not available yet"}
        onClick={onToggle}
        className={cn(
          "flex h-6.5 w-11.5 shrink-0 rounded-full p-0.75 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed",
          isOn ? "justify-end bg-primary" : "justify-start bg-foreground/20",
        )}
      >
        <span className="size-5 rounded-full bg-card" />
      </button>
    </div>
  );
}

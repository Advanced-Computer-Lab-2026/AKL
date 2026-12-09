import { cn } from "@/lib/utils";

interface VisibilitySwitchProps {
  id: string;
  label: string;
  description: string;
  isOn: boolean;
  onToggle: () => void;
}

/** An on/off switch with a label and a line explaining what it does. */
export function VisibilitySwitch({ id, label, description, isOn, onToggle }: VisibilitySwitchProps) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1">
        <span id={`${id}-label`} className="text-sm font-semibold">
          {label}
        </span>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        onClick={onToggle}
        className={cn(
          "mt-0.5 flex h-6.5 w-11.5 shrink-0 rounded-full p-0.75 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
          isOn ? "justify-end bg-primary" : "justify-start bg-foreground/20",
        )}
      >
        <span className="size-5 rounded-full bg-card" />
      </button>
    </div>
  );
}

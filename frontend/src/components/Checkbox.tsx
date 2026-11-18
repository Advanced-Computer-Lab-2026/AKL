import { Check } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

type CheckboxProps = Omit<React.ComponentProps<"input">, "type">;

/**
 * The app's tick box, styled like the graduation plan's: a rounded outline
 * that fills espresso with a cream tick when checked.
 */
export function Checkbox({ checked, className, ...props }: CheckboxProps) {
  return (
    <span className="relative inline-grid size-5 shrink-0 place-items-center align-middle">
      <input
        type="checkbox"
        checked={checked}
        className={cn(
          "size-5 cursor-pointer appearance-none rounded-md border-2 border-border bg-background transition-colors outline-none",
          "checked:border-primary checked:bg-primary hover:border-primary/70",
          "focus-visible:ring-3 focus-visible:ring-ring/50",
          "disabled:cursor-not-allowed disabled:hover:border-border",
          "disabled:checked:border-muted-foreground/40 disabled:checked:bg-muted-foreground/40",
          className,
        )}
        {...props}
      />
      {checked && (
        <Check
          aria-hidden="true"
          className="pointer-events-none absolute size-3.5 text-primary-foreground"
          strokeWidth={3}
        />
      )}
    </span>
  );
}

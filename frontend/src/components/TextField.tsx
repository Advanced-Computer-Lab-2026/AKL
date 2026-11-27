import type * as React from "react";

import { cn } from "@/lib/utils";

interface TextFieldProps extends Omit<React.ComponentProps<"input">, "id"> {
  id: string;
  label: string;
  error?: string;
  /** Content placed inside the input on the right, e.g. a show/hide button */
  endSlot?: React.ReactNode;
  /** Hides the label visually; screen readers still read it. */
  hideLabel?: boolean;
}

export function TextField({
  id,
  label,
  error,
  endSlot,
  hideLabel,
  className,
  ...inputProps
}: TextFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={cn("text-sm font-semibold", hideLabel && "sr-only")}
      >
        {label}
        {inputProps.required && (
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
        )}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-11 w-full rounded-lg border border-input bg-card px-3 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20",
            endSlot && "pr-12",
            className,
          )}
          {...inputProps}
        />
        {endSlot && (
          <div className="absolute inset-y-0 right-1 flex items-center">
            {endSlot}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

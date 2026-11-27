import type * as React from "react";

import { cn } from "@/lib/utils";

interface TextAreaFieldProps extends Omit<
  React.ComponentProps<"textarea">,
  "id" | "value"
> {
  id: string;
  label: string;
  value: string;
  error?: string;
  /** Marks the field mandatory: a red asterisk after the label, and `required` for assistive tech. */
  isRequired?: boolean;
}

/** A labelled multi-line input; shows a character count when `maxLength` is set. */
export function TextAreaField({
  id,
  label,
  value,
  error,
  isRequired = false,
  maxLength,
  className,
  ...textareaProps
}: TextAreaFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {isRequired && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-destructive">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        aria-required={isRequired || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "w-full rounded-control border border-input bg-card px-3 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20",
          className,
        )}
        {...textareaProps}
      />
      <div className="flex justify-between gap-3 text-sm">
        <p id={errorId} className="text-destructive">
          {error}
        </p>
        {maxLength !== undefined && (
          <p className="shrink-0 text-xs text-muted-foreground">
            {value.length}/{maxLength}
          </p>
        )}
      </div>
    </div>
  );
}

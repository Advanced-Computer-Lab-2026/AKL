import type * as React from "react";

import { cn } from "@/lib/utils";

interface SelectFieldProps extends Omit<React.ComponentProps<"select">, "id"> {
  id: string;
  label: string;
  /** Keeps the label for screen readers only, for rows that are compact. */
  isLabelHidden?: boolean;
}

export function SelectField({
  id,
  label,
  isLabelHidden,
  className,
  children,
  ...selectProps
}: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={cn("text-sm font-semibold", isLabelHidden && "sr-only")}
      >
        {label}
      </label>
      <select
        id={id}
        className={cn(
          "h-11 w-full rounded-lg border border-input bg-card px-3 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
        {...selectProps}
      >
        {children}
      </select>
    </div>
  );
}

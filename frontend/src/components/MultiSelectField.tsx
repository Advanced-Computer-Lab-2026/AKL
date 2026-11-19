import type * as React from "react";

import { MultiSelect, type MultiSelectProps } from "@/components/ui/multi-select";
import { cn } from "@/lib/utils";

export interface MultiSelectFieldProps extends Omit<MultiSelectProps, "id" | "aria-label"> {
  id: string;
  label: string;
  /** Keeps the label for screen readers only, for rows that are compact. */
  isLabelHidden?: boolean;
}

export function MultiSelectField({
  id,
  label,
  isLabelHidden,
  className,
  ...selectProps
}: MultiSelectFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={cn("text-sm font-semibold", isLabelHidden && "sr-only")}
      >
        {label}
      </label>
      <MultiSelect id={id} aria-label={label} className={className} {...selectProps} />
    </div>
  );
}

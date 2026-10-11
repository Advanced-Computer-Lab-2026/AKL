import type * as React from "react";

import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface SelectFieldProps extends Omit<React.ComponentProps<typeof Select>, "id" | "aria-label"> {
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
      <Select id={id} className={className} {...selectProps}>
        {children}
      </Select>
    </div>
  );
}

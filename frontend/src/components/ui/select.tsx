import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

interface OptionData {
  value: string;
  label: React.ReactNode;
  disabled: boolean;
}

/** Reads `<option>` children (also inside fragments and mapped arrays) into plain data. */
function readOptions(children: React.ReactNode): OptionData[] {
  const options: OptionData[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
    };
    if (child.type === React.Fragment) {
      options.push(...readOptions(props.children));
    } else if (child.type === "option") {
      options.push({
        value: String(props.value ?? ""),
        label: props.children,
        disabled: !!props.disabled,
      });
    }
  });
  return options;
}

interface SelectProps {
  id?: string;
  name?: string;
  value: string | number;
  /** Called like a native select's: the new value is `event.target.value`. */
  onChange?: (event: { target: { value: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  "aria-label"?: string;
  /** `<option>` elements, as with a native `<select>`. */
  children: React.ReactNode;
}

/** The app's dropdown: a styled listbox that takes the same props and `<option>` children as `<select>`. */
export function Select({
  id,
  name,
  value,
  onChange,
  disabled,
  required,
  className,
  "aria-label": ariaLabel,
  children,
}: SelectProps) {
  const options = readOptions(children);
  const current = String(value);
  const selected = options.find((option) => option.value === current);

  return (
    <SelectPrimitive.Root
      id={id}
      name={name}
      value={current}
      disabled={disabled}
      required={required}
      onValueChange={(next) => onChange?.({ target: { value: String(next ?? "") } })}
    >
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-control border border-input bg-card px-3 text-left text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label}</span>
        <SelectPrimitive.Icon>
          <ChevronDown className="size-4 opacity-60" aria-hidden />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          sideOffset={4}
          alignItemWithTrigger={false}
          className="z-[60]"
        >
          <SelectPrimitive.Popup className="max-h-64 min-w-(--anchor-width) overflow-y-auto rounded-container border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex cursor-default items-center gap-2 rounded-control px-3 py-2 text-sm outline-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              >
                <SelectPrimitive.ItemText className="flex-1">
                  {option.label}
                </SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check className="size-4" aria-hidden />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

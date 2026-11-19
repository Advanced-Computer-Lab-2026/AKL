import * as React from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

/** Reads `<option>` children (including fragments) into option objects. */
function readOptionChildren(children: React.ReactNode): MultiSelectOption[] {
  const options: MultiSelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
    };
    if (child.type === React.Fragment) {
      options.push(...readOptionChildren(props.children));
    } else if (child.type === "option") {
      const val = String(props.value ?? "");
      // Skip empty string value if it represents the placeholder "All"
      if (val !== "") {
        options.push({
          value: val,
          label: props.children,
          disabled: !!props.disabled,
        });
      }
    }
  });
  return options;
}

export interface MultiSelectProps {
  id?: string;
  name?: string;
  value: string[] | string;
  onChange: (values: string[]) => void;
  options?: MultiSelectOption[];
  placeholder?: string;
  allLabel?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  children?: React.ReactNode;
}

/**
 * MultiSelect: A dropdown allowing users to select multiple options at once.
 * Styled in Jadwal's Paper Timetable design system.
 */
export function MultiSelect({
  id,
  value,
  onChange,
  options: optionsProp,
  placeholder = "All",
  allLabel = "All",
  disabled = false,
  className,
  "aria-label": ariaLabel,
  children,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [filterText, setFilterText] = React.useState("");

  // Normalize value to array
  const selectedValues = React.useMemo(() => {
    if (Array.isArray(value)) return value.map(String).filter(Boolean);
    if (typeof value === "string" && value.trim()) {
      return value.split(",").map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }, [value]);

  // Combine options from prop and children
  const allOptions = React.useMemo(() => {
    if (optionsProp && optionsProp.length > 0) return optionsProp;
    if (children) return readOptionChildren(children);
    return [];
  }, [optionsProp, children]);

  // Map for fast label lookup
  const optionMap = React.useMemo(() => {
    const map = new Map<string, React.ReactNode>();
    for (const opt of allOptions) {
      map.set(opt.value, opt.label);
    }
    return map;
  }, [allOptions]);

  // Filtered options based on search input
  const filteredOptions = React.useMemo(() => {
    if (!filterText.trim()) return allOptions;
    const term = filterText.toLowerCase().trim();
    return allOptions.filter((opt) => {
      const text = typeof opt.label === "string" ? opt.label : opt.value;
      return String(text).toLowerCase().includes(term);
    });
  }, [allOptions, filterText]);

  const toggleOption = (optVal: string) => {
    if (selectedValues.includes(optVal)) {
      onChange(selectedValues.filter((v) => v !== optVal));
    } else {
      onChange([...selectedValues, optVal]);
    }
  };

  const selectAllFiltered = () => {
    const available = filteredOptions
      .filter((o) => !o.disabled)
      .map((o) => o.value);
    const set = new Set([...selectedValues, ...available]);
    onChange(Array.from(set));
  };

  const clearSelection = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    onChange([]);
  };

  // Label to render in trigger
  const triggerLabel = React.useMemo(() => {
    if (selectedValues.length === 0) {
      return (
        <span className="truncate text-muted-foreground">
          {placeholder || allLabel}
        </span>
      );
    }

    const first = optionMap.get(selectedValues[0]) ?? selectedValues[0];
    if (selectedValues.length === 1) {
      return <span className="truncate text-foreground font-medium">{first}</span>;
    }

    const second = optionMap.get(selectedValues[1]) ?? selectedValues[1];
    if (selectedValues.length === 2) {
      return (
        <span className="truncate text-foreground font-medium">
          {first}, {second}
        </span>
      );
    }

    return (
      <span className="flex items-center gap-1.5 truncate text-foreground font-medium">
        <span className="truncate">{first}, {second}</span>
        <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.2 text-xs font-semibold text-primary">
          +{selectedValues.length - 2}
        </span>
      </span>
    );
  }, [selectedValues, optionMap, placeholder, allLabel]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-expanded={open}
            className={cn(
              "flex h-11 w-full items-center justify-between gap-2 rounded-control border border-input bg-card px-3 text-left text-base transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
              className,
            )}
          />
        }
      >
        <div className="min-w-0 flex-1 truncate flex items-center gap-1.5">
          {triggerLabel}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {selectedValues.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={clearSelection}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  clearSelection();
                }
              }}
              title="Clear selection"
              aria-label="Clear selection"
              className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3" />
            </span>
          )}
          <ChevronDown className="size-4 opacity-60" aria-hidden />
        </div>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[min(22rem,calc(100vw-2rem))] p-2 shadow-lg"
      >
        {allOptions.length >= 5 && (
          <div className="relative mb-2">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Search options…"
              className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </div>
        )}

        <div className="mb-1.5 flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span>
            {selectedValues.length > 0
              ? `${selectedValues.length} selected`
              : "None selected"}
          </span>
          <div className="flex items-center gap-2">
            {filteredOptions.length > 0 && (
              <button
                type="button"
                onClick={selectAllFiltered}
                className="font-medium text-primary hover:underline"
              >
                Select all
              </button>
            )}
            {selectedValues.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="font-medium text-destructive hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="max-h-56 overflow-y-auto flex flex-col gap-0.5">
          {filteredOptions.length === 0 ? (
            <div className="py-4 text-center text-xs text-muted-foreground">
              No matching options.
            </div>
          ) : (
            filteredOptions.map((option) => {
              const isSelected = selectedValues.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={option.disabled}
                  onClick={() => toggleOption(option.value)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50",
                    isSelected && "bg-accent/60 font-medium text-accent-foreground",
                  )}
                >
                  <div
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card",
                    )}
                  >
                    {isSelected && <Check className="size-3 stroke-[3]" />}
                  </div>
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

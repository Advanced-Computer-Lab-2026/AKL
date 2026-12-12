import * as React from "react";

import { cn } from "@/lib/utils";

import type { RoomType } from "../api";
import { ROOM_TYPES } from "../labels";

interface RoomTypePickerProps {
  value: RoomType;
  onChange: (value: RoomType) => void;
}

/** The six room types as one choice; arrow keys move between them. */
export function RoomTypePicker({ value, onChange }: RoomTypePickerProps) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const move = (from: number, step: number) => {
    const next = (from + step + ROOM_TYPES.length) % ROOM_TYPES.length;
    onChange(ROOM_TYPES[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Room type"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      {ROOM_TYPES.map(({ value: type, label, hint }, index) => {
        const isSelected = type === value;
        return (
          <button
            key={type}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(type)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              }
            }}
            className={cn(
              "flex min-h-14 min-w-0 flex-col items-start justify-center gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted",
            )}
          >
            <span className="text-sm font-semibold">{label}</span>
            <span
              className={cn(
                "text-xs",
                isSelected
                  ? "text-primary-foreground/85"
                  : "text-muted-foreground",
              )}
            >
              {hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}

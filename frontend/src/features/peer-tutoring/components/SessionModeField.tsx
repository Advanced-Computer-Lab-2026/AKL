import { MapPin, Video } from "lucide-react";

import { cn } from "@/lib/utils";

import { MODE_LABEL } from "../labels";
import type { SessionMode } from "../types";

interface SessionModeFieldProps {
  value: SessionMode;
  onChange: (mode: SessionMode) => void;
}

const MODES = [
  { mode: "IN_PERSON", icon: MapPin },
  { mode: "ONLINE", icon: Video },
] as const;

/** On campus or online, as two segmented buttons. */
export function SessionModeField({ value, onChange }: SessionModeFieldProps) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">Where</legend>
      <div role="radiogroup" aria-label="Where" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {MODES.map(({ mode, icon: Icon }) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            onClick={() => onChange(mode)}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-2 rounded-control border text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
              value === mode
                ? "border-border bg-card text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {MODE_LABEL[mode]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

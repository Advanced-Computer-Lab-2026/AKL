import { Check } from "lucide-react";

import { usePalette } from "@/hooks/usePalette";
import { PALETTES } from "@/lib/palettes";
import { cn } from "@/lib/utils";

import { ThemePreview } from "./ThemePreview";

export function ThemeSetting() {
  const { palette, setPalette } = usePalette();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Theme</h3>
        <p className="text-xs text-muted-foreground">
          Choose one of the four color themes for your workspace.
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label="Theme"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {PALETTES.map(({ id, label, description }) => {
          const isSelected = id === palette;

          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setPalette(id)}
              className={cn(
                "group flex flex-col gap-3 rounded-xl border p-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected
                  ? "border-primary bg-muted/60 ring-2 ring-primary/20"
                  : "border-border bg-card hover:border-foreground/30 hover:bg-muted/30",
              )}
            >
              <ThemePreview id={id} />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {description}
                  </span>
                </div>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-transparent group-hover:border-foreground/40",
                  )}
                >
                  <Check className="size-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

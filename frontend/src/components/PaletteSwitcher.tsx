import { Popover } from "@base-ui/react/popover";
import { Check, Palette } from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePalette } from "@/hooks/usePalette";
import { PALETTES, type PaletteId } from "@/lib/palettes";
import { cn } from "@/lib/utils";

/** Tiny preview of a palette. Scoping data-palette makes it use its own tokens. */
function PalettePreview({ id }: { id: PaletteId }) {
  return (
    <span
      data-palette={id}
      aria-hidden="true"
      className="flex h-11 w-16 shrink-0 overflow-hidden rounded-md border border-border bg-background"
    >
      <span className="w-4 bg-sidebar" />
      <span className="flex flex-1 flex-col justify-center gap-1 px-1.5">
        <span className="h-1.5 rounded-sm bg-course-1" />
        <span className="h-1.5 rounded-sm bg-course-2" />
        <span className="h-1.5 rounded-sm bg-course-3" />
      </span>
    </span>
  );
}

export function PaletteSwitcher() {
  const { palette, setPalette } = usePalette();

  return (
    <Popover.Root>
      <Popover.Trigger
        render={
          <Button variant="outline" size="icon" aria-label="Change palette" />
        }
      >
        <Palette />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8}>
          <Popover.Popup className="z-50 w-72 rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-sm outline-none">
            <Popover.Title className="px-1 pb-2 font-heading text-base font-semibold">
              Palette
            </Popover.Title>
            <div
              role="radiogroup"
              aria-label="Palette"
              className="flex flex-col gap-1"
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
                      "flex items-center gap-3 rounded-xl border border-transparent p-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      isSelected && "border-border bg-muted",
                    )}
                  >
                    <PalettePreview id={id} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {description}
                      </span>
                    </span>
                    {isSelected && <Check className="size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

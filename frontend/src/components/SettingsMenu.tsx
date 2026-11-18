import { Popover } from "@base-ui/react/popover";
import { LogOut, Palette } from "lucide-react";

import { PalettePicker } from "@/components/PalettePicker";
import { Button } from "@/components/ui/button";

interface SettingsMenuProps {
  onLogout: () => void;
  /** Which side of the settings button the menu opens on. */
  side: "right" | "bottom";
  className?: string;
}

/** A small theme button that opens the palette choices and log out. */
export function SettingsMenu({ onLogout, side, className }: SettingsMenuProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Theme settings"
            title="Theme settings"
            className={className}
          />
        }
      >
        <Palette className="size-5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side={side}
          align="end"
          sideOffset={8}
          className="z-50"
        >
          <Popover.Popup className="w-64 rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-sm outline-none">
            <Popover.Title className="px-1 pb-2 font-heading text-base font-semibold">
              Palette
            </Popover.Title>
            <PalettePicker />
            <div className="mt-2 border-t border-border pt-2">
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={onLogout}
              >
                <LogOut />
                Log out
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

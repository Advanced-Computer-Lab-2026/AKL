import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { AlertTriangle, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LogoutButtonProps {
  onLogout: () => void;
  className?: string;
}

/**
 * Red, prominent logout button that opens a small warning confirmation overlay
 * asking "Are you sure you want to logout?" before logging out.
 */
export function LogoutButton({ onLogout, className }: LogoutButtonProps) {
  const [open, setOpen] = React.useState(false);

  const handleConfirmLogout = () => {
    setOpen(false);
    onLogout();
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <Button
            type="button"
            variant="default"
            aria-label="Log out"
            title="Log out"
            className={cn(
              "h-11 gap-2.5 rounded-lg bg-failed px-6 text-base font-semibold text-failed-foreground shadow-xs hover:bg-failed/90 focus-visible:ring-failed/40",
              className,
            )}
          />
        }
      >
        <LogOut className="size-5 shrink-0" />
        <span>Log out</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          className="z-50"
        >
          <Popover.Popup className="w-72 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl outline-none">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-failed/15 text-failed">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <Popover.Title className="font-heading text-sm font-semibold text-foreground">
                  Are you sure you want to logout?
                </Popover.Title>
                <Popover.Description className="mt-1 text-xs text-muted-foreground">
                  You will need to sign back in to access your account.
                </Popover.Description>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmLogout}
                className="bg-failed font-semibold text-failed-foreground hover:bg-failed/90"
              >
                <LogOut className="size-3.5" />
                Log out
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

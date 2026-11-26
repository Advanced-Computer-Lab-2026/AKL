import { Bell, BellOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useNotificationPopups } from "@/lib/preferences";

export function PopupSetting() {
  const { enabled: popupsEnabled, toggle: togglePopups } =
    useNotificationPopups();

  return (
    <div className="flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">Popups</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {popupsEnabled
            ? "All popups, alerts, and notifications are enabled."
            : "All popups are disabled, including warning alerts and notification popups."}
        </p>
      </div>
      <Button
        type="button"
        variant={popupsEnabled ? "default" : "outline"}
        onClick={togglePopups}
        aria-pressed={popupsEnabled}
        className="min-w-36 shrink-0 justify-center gap-2 font-medium"
      >
        {popupsEnabled ? (
          <>
            <Bell className="size-4 shrink-0" />
            <span>Enabled</span>
          </>
        ) : (
          <>
            <BellOff className="size-4 shrink-0" />
            <span>Disabled</span>
          </>
        )}
      </Button>
    </div>
  );
}

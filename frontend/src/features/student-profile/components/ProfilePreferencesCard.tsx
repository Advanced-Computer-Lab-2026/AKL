import { PalettePicker } from "@/components/PalettePicker";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import {
  useNotificationPopups,
  useSidebarMode,
  type SidebarMode,
} from "@/lib/preferences";

import { SwitchRow } from "./SwitchRow";

const SIDEBAR_MODE_LABEL: Record<SidebarMode, string> = {
  auto: "Automatic",
  extended: "Extended",
  minimized: "Collapsed",
};

/** Theme, sidebar and popups work; reminders and the email have nothing behind them yet. */
export function ProfilePreferencesCard({ isStudent }: { isStudent: boolean }) {
  const popups = useNotificationPopups();
  const sidebar = useSidebarMode();

  return (
    <SectionCard title="Preferences">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Theme</span>
          <PalettePicker />
        </div>
        <hr className="border-border" />
        <div className="flex items-center gap-3">
          <span className="flex-1 text-sm">Sidebar size</span>
          <Button
            type="button"
            variant="outline"
            onClick={sidebar.cycleMode}
            aria-label={`Sidebar size: ${SIDEBAR_MODE_LABEL[sidebar.mode]}. Change`}
          >
            {SIDEBAR_MODE_LABEL[sidebar.mode]}
          </Button>
        </div>
        <SwitchRow
          label="Popups"
          isOn={popups.enabled}
          onToggle={popups.toggle}
        />
        {isStudent && (
          <>
            <SwitchRow label="Class reminders" />
            <SwitchRow label="Weekly summary email" />
          </>
        )}
      </div>
    </SectionCard>
  );
}

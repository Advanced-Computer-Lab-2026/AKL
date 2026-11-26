import { PalettePicker } from "@/components/PalettePicker";
import { SectionCard } from "@/components/SectionCard";
import { useNotificationPopups } from "@/lib/preferences";

import { SwitchRow } from "./SwitchRow";

/** Theme and popups work; reminders and the email have nothing behind them yet. */
export function ProfilePreferencesCard() {
  const popups = useNotificationPopups();

  return (
    <SectionCard title="Preferences">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Theme</span>
          <PalettePicker />
        </div>
        <hr className="border-border" />
        <SwitchRow
          label="Popups"
          isOn={popups.enabled}
          onToggle={popups.toggle}
        />
        <SwitchRow label="Class reminders" />
        <SwitchRow label="Weekly summary email" />
      </div>
    </SectionCard>
  );
}

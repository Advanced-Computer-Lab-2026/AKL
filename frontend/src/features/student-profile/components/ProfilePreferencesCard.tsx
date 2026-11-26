import { SectionCard } from "@/components/SectionCard";
import { usePalette } from "@/hooks/usePalette";
import { useNotificationPopups } from "@/lib/preferences";

import { SegmentButton } from "./SegmentButton";
import { SwitchRow } from "./SwitchRow";

const SEGMENTS = "flex gap-1 rounded-large bg-muted p-1";

/** The draft's preferences. Language and reminders have nothing behind them yet. */
export function ProfilePreferencesCard() {
  const { palette, setPalette } = usePalette();
  const popups = useNotificationPopups();

  return (
    <SectionCard title="Preferences">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Theme</span>
          <div role="group" aria-label="Theme" className={SEGMENTS}>
            <SegmentButton
              isSelected={palette !== "dark"}
              onClick={() => setPalette("light")}
            >
              Light
            </SegmentButton>
            <SegmentButton
              isSelected={palette === "dark"}
              onClick={() => setPalette("dark")}
            >
              Dark
            </SegmentButton>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Language</span>
          <div role="group" aria-label="Language" className={SEGMENTS}>
            <SegmentButton isSelected>English</SegmentButton>
            <SegmentButton isSelected={false} isDisabled>
              عربي
            </SegmentButton>
          </div>
        </div>
        <hr className="border-border" />
        <SwitchRow
          label="Popups"
          isOn={popups.enabled}
          onToggle={popups.toggle}
        />
        <SwitchRow label="Class reminders" />
        <SwitchRow label="Deadline alerts" />
        <SwitchRow label="Weekly summary email" />
      </div>
    </SectionCard>
  );
}

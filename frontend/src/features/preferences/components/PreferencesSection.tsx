import { SectionCard } from "@/components/SectionCard";

import { PopupSetting } from "./PopupSetting";
import { SidebarModeSetting } from "./SidebarModeSetting";
import { ThemeSetting } from "./ThemeSetting";

export function PreferencesSection() {
  return (
    <SectionCard title="Preferences">
      <div className="flex flex-col gap-6 divide-y divide-border/60">
        <ThemeSetting />
        <SidebarModeSetting />
        <PopupSetting />
      </div>
    </SectionCard>
  );
}

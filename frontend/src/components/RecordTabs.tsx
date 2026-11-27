import { NavLink } from "react-router";

import { cn } from "@/lib/utils";

interface RecordTabsProps {
  label: string;
  tabs: readonly { label: string; to: string }[];
}

/**
 * Links styled as tabs. Switching replaces the history entry, so the
 * browser's Back button leaves the page instead of stepping through tabs.
 * A tab is active only on its exact route, so a "details" tab at /x isn't
 * also active on /x/schedule. The row scrolls sideways on narrow screens.
 */
export function RecordTabs({ label, tabs }: RecordTabsProps) {
  return (
    <nav
      aria-label={label}
      className="flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b border-border"
    >
      {tabs.map(({ label: tabLabel, to }) => (
        <NavLink
          key={to}
          to={to}
          replace
          end
          className={({ isActive }) =>
            cn(
              "-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )
          }
        >
          {tabLabel}
        </NavLink>
      ))}
    </nav>
  );
}

import { NavLink } from "react-router";

import { cn } from "@/lib/utils";

interface RecordTabsProps {
  label: string;
  tabs: readonly { label: string; to: string }[];
}

/**
 * Links styled as tabs. Switching replaces the history entry, so the
 * browser's Back button leaves the page instead of stepping through tabs.
 */
export function RecordTabs({ label, tabs }: RecordTabsProps) {
  return (
    <nav aria-label={label} className="flex gap-1 border-b border-border">
      {tabs.map(({ label: tabLabel, to }) => (
        <NavLink
          key={to}
          to={to}
          replace
          className={({ isActive }) =>
            cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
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

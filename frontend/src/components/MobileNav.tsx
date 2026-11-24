import { NavLink } from "react-router";

import type { Role, StudentProfile } from "@/lib/auth-types";
import { flattenNavItems, getNavItems, isHomeRoute } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { withRememberedQuery } from "@/lib/listMemory";

interface MobileNavProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
}

/** Horizontal nav for small screens, where the sidebar is hidden. */
export function MobileNav({ role, studentType }: MobileNavProps) {
  const pages = flattenNavItems(getNavItems(role, studentType)).filter((item) => item.to);

  return (
    <nav
      aria-label="Main"
      className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:hidden print:hidden"
    >
      {pages.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.label}
            to={withRememberedQuery(item.to!)}
            end={isHomeRoute(item.to!)}
            className={({ isActive }) =>
              cn(
                "inline-flex shrink-0 items-center rounded-full border border-border px-3.5 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isActive
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "bg-card hover:bg-muted",
              )
            }
          >
            <Icon className="mr-1.5 size-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

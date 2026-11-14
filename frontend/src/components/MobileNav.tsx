import { NavLink } from "react-router";

import type { Role, StudentProfile } from "@/lib/auth-types";
import { getNavItems, isHomeRoute } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
}

/** Horizontal nav for small screens, where the sidebar is hidden. */
export function MobileNav({ role, studentType }: MobileNavProps) {
  const pages = getNavItems(role, studentType).filter((item) => item.to);

  return (
    <nav
      aria-label="Main"
      className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:hidden print:hidden"
    >
      {pages.map((item) => (
        <NavLink
          key={item.label}
          to={item.to!}
          end={isHomeRoute(item.to!)}
          className={({ isActive }) =>
            cn(
              "shrink-0 rounded-full border border-border px-4 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isActive
                ? "border-transparent bg-primary text-primary-foreground"
                : "bg-card hover:bg-muted",
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

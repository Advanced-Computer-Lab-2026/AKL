import { PanelLeftClose } from "lucide-react";
import { NavLink } from "react-router";

import { Logo } from "@/components/Logo";
import { SettingsMenu } from "@/components/SettingsMenu";
import type { Role } from "@/lib/auth-types";
import { getNavItems, isHomeRoute, PROFILE_ROUTE } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ITEM_CLASSES =
  "rounded-[10px] px-3.5 py-2.5 text-left text-base transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50";
const ACTIVE_CLASSES =
  "bg-sidebar-accent font-semibold text-sidebar-accent-foreground";
const IDLE_CLASSES = "hover:bg-sidebar-muted";

interface AppSidebarProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  name: string;
  subtitle: string;
  onLogout: () => void;
  onCollapse: () => void;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function AppSidebar({
  role,
  studentType,
  name,
  subtitle,
  onLogout,
  onCollapse,
}: AppSidebarProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col gap-8 overflow-hidden border-r border-sidebar-border bg-sidebar px-5 py-7 text-sidebar-foreground md:flex">
      <div className="flex items-center justify-between">
        <Logo surface="sidebar" className="px-3 pt-2" />
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={onCollapse}
          className="rounded-lg p-2 transition-colors outline-none hover:bg-sidebar-muted focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
        >
          <PanelLeftClose className="size-5" />
        </button>
      </div>

      <nav
        aria-label="Main"
        className="flex min-h-0 flex-col gap-1 overflow-y-auto"
      >
        {getNavItems(role, studentType).map((item) =>
          item.to ? (
            <NavLink
              key={item.label}
              to={item.to}
              end={isHomeRoute(item.to)}
              className={({ isActive }) =>
                cn(ITEM_CLASSES, isActive ? ACTIVE_CLASSES : IDLE_CLASSES)
              }
            >
              {item.label}
            </NavLink>
          ) : (
            <button
              key={item.label}
              type="button"
              className={cn(ITEM_CLASSES, IDLE_CLASSES)}
            >
              {item.label}
            </button>
          ),
        )}
      </nav>

      <div className="mt-auto flex items-center gap-2">
        <NavLink
          to={PROFILE_ROUTE}
          aria-label={`My profile: ${name}, ${subtitle}`}
          className={({ isActive }) =>
            cn(
              "flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "bg-sidebar-muted hover:brightness-95",
            )
          }
        >
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-course-1 text-sm font-semibold text-course-1-foreground"
          >
            {getInitials(name)}
          </span>
          <span aria-hidden="true" className="min-w-0 text-sm leading-tight">
            <span className="block truncate font-semibold">{name}</span>
            <span className="block text-xs opacity-75">{subtitle}</span>
          </span>
        </NavLink>
        <SettingsMenu side="right" onLogout={onLogout} />
      </div>
    </aside>
  );
}

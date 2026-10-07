import { Logo } from "@/components/Logo";
import type { Role } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

const NAV_ITEMS: Record<Role, readonly string[]> = {
  STUDENT: [
    "Dashboard",
    "My schedule",
    "Courses",
    "Assignments",
    "Grades",
    "Messages",
  ],
  ADVISOR: ["Dashboard", "My students", "Messages"],
  COORDINATOR: ["Dashboard", "Students", "Advisors", "Courses", "Messages"],
  ADMINISTRATOR: ["Dashboard", "Users", "Academic terms", "Courses"],
};

const ACTIVE_ITEM = "Dashboard";

interface AppSidebarProps {
  role: Role;
  name: string;
  subtitle: string;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function AppSidebar({ role, name, subtitle }: AppSidebarProps) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-8 bg-sidebar p-4 text-sidebar-foreground md:flex">
      <Logo surface="sidebar" className="mx-3 mt-2 h-9" />

      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV_ITEMS[role].map((item) => {
          const isActive = item === ACTIVE_ITEM;

          return (
            <button
              key={item}
              type="button"
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-muted",
              )}
            >
              {item}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto flex items-center gap-3 rounded-xl bg-sidebar-muted p-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-course-1 text-xs font-semibold text-course-1-foreground"
        >
          {getInitials(name)}
        </span>
        <span className="min-w-0 text-sm leading-tight">
          <span className="block truncate font-semibold">{name}</span>
          <span className="block text-xs opacity-75">{subtitle}</span>
        </span>
      </div>
    </aside>
  );
}

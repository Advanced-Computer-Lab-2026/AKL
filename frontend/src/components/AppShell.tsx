import * as React from "react";
import { PanelLeftOpen } from "lucide-react";
import { Outlet, useLocation } from "react-router";

import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { NotificationCornerBell } from "@/features/notifications";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth-types";
import { NOTIFICATIONS_ROUTE } from "@/lib/navigation";

/** Sidebar + header layout for every logged-in page. */
export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  if (!user) return null;

  const subtitle = ROLE_LABEL[user.role];

  return (
    <div className="min-h-svh bg-background text-foreground print:min-h-0 print:bg-white">
      {pathname !== NOTIFICATIONS_ROUTE && <NotificationCornerBell />}

      {isCollapsed ? (
        <div className="fixed inset-y-0 left-0 z-20 hidden w-14 justify-center border-r border-sidebar-border bg-sidebar pt-7 text-sidebar-foreground md:flex print:hidden">
          <button
            type="button"
            aria-label="Open sidebar"
            onClick={() => setIsCollapsed(false)}
            className="h-fit rounded-lg p-2 transition-colors outline-none hover:bg-sidebar-muted focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
          >
            <PanelLeftOpen className="size-5" />
          </button>
        </div>
      ) : (
        <AppSidebar
          onCollapse={() => setIsCollapsed(true)}
          role={user.role}
          studentType={user.studentProfile?.studentType}
          name={user.fullName}
          subtitle={subtitle}
          onLogout={logout}
        />
      )}

      <div
        className={cn(
          "flex min-h-svh min-w-0 flex-col gap-6 p-4 sm:px-8 sm:py-7",
          isCollapsed ? "md:ml-14" : "md:ml-60",
          "print:min-h-0 print:p-0 print:m-0 print:ml-0 print:gap-4",
        )}
      >
        <AppHeader
          firstName={user.fullName.split(" ")[0] ?? user.fullName}
          isDashboard={pathname === ROLE_HOME[user.role]}
          onLogout={logout}
        />
        <MobileNav
          role={user.role}
          studentType={user.studentProfile?.studentType}
        />
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

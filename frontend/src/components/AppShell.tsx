import { Outlet, useLocation } from "react-router";

import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth-types";

/** Sidebar + header layout for every logged-in page. */
export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  if (!user) return null;

  const subtitle = ROLE_LABEL[user.role];
  const isDashboard = pathname === ROLE_HOME[user.role];

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <AppSidebar role={user.role} name={user.fullName} subtitle={subtitle} />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:px-8 sm:py-7">
        <AppHeader
          firstName={user.fullName.split(" ")[0] ?? user.fullName}
          subtitle={subtitle}
          showGreeting={isDashboard}
          onLogout={logout}
        />
        <MobileNav role={user.role} />
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

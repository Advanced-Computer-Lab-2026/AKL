import * as React from "react";
import { Outlet, useLocation } from "react-router";

import { AppHeader } from "@/components/AppHeader";
import { AppSidebar, type SidebarMode } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth-types";
import { finishRouteTransition } from "@/lib/viewTransition";

const SIDEBAR_STORAGE_KEY = "jadwal-sidebar-mode";

/** Sidebar + header layout for every logged-in page. */
export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  // Mode defaults to "auto" (minimizes automatically, overlays on hover).
  // Accessible modes: "auto" -> "extended" -> "minimized" -> "auto".
  const [mode, setMode] = React.useState<SidebarMode>(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY) as SidebarMode;
      if (stored === "auto" || stored === "extended" || stored === "minimized") {
        return stored;
      }
    } catch {
      // Use the default when browser storage is unavailable.
    }
    return "auto";
  });

  const handleCycleMode = React.useCallback(() => {
    setMode((prev) => {
      const next: SidebarMode =
        prev === "auto"
          ? "extended"
          : prev === "extended"
            ? "minimized"
            : "auto";
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
      } catch {
        // Keep the chosen mode for this session when storage is unavailable.
      }
      return next;
    });
  }, []);

  // The new route is on the page: a view transition waiting for it can go on.
  React.useLayoutEffect(finishRouteTransition, [pathname]);

  if (!user) return null;

  const subtitle = ROLE_LABEL[user.role];

  return (
    <div className="min-h-svh bg-background text-foreground print:min-h-0 print:bg-white">
      <AppSidebar
        role={user.role}
        studentType={user.studentProfile?.studentType}
        name={user.fullName}
        subtitle={subtitle}
        mode={mode}
        onCycleMode={handleCycleMode}
        onLogout={logout}
      />

      {/*
        Default size for every page is sized for the minimized sidebar (md:ml-16).
        The sidebar is an overlay that hides what is under it in automatic mode,
        except in extended mode where it adjusts the page margin (md:ml-64) for visibility.
      */}
      <div
        className={cn(
          "flex min-h-svh min-w-0 flex-col gap-6 p-4 sm:px-8 sm:py-7 transition-[margin] duration-200 ease-in-out",
          mode === "extended" ? "md:ml-64" : "md:ml-16",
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
        {/* Keyed by section (e.g. /advisor/students), so the entrance plays when the sidebar changes page, not within one. */}
        <main
          key={pathname.split("/").slice(0, 3).join("/")}
          className="min-w-0 flex-1 motion-safe:animate-page-in"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import * as React from "react";
import { Outlet, useLocation } from "react-router";

import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import {
  ASSISTANT_DATA_CHANGED_EVENT,
  AssistantDock,
} from "@/features/assistant";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABEL } from "@/lib/auth-types";
import { rememberLocation } from "@/lib/listMemory";
import { MESSAGES_PATH } from "@/lib/routes";
import { useSidebarMode } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { finishRouteTransition } from "@/lib/viewTransition";

/** Sidebar + header layout for every logged-in page. */
export function AppShell() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const { mode } = useSidebarMode();
  const [outletRefreshKey, setOutletRefreshKey] = React.useState(0);

  React.useEffect(() => {
    const handleAssistantDataChanged = () =>
      setOutletRefreshKey((current) => current + 1);
    window.addEventListener(
      ASSISTANT_DATA_CHANGED_EVENT,
      handleAssistantDataChanged,
    );
    return () => {
      window.removeEventListener(
        ASSISTANT_DATA_CHANGED_EVENT,
        handleAssistantDataChanged,
      );
    };
  }, []);

  // Each list's filters are kept while you stay in its section (see listMemory).
  React.useEffect(() => rememberLocation(pathname, search), [pathname, search]);

  // The new route is on the page: a view transition waiting for it can go on.
  React.useLayoutEffect(finishRouteTransition, [pathname]);

  if (!user) return null;

  const student = user.studentProfile;
  const subtitle = student
    ? `Year ${Math.ceil(student.currentSemester / 2)} · ${student.major === "CS" ? "Computer Science" : student.major}`
    : ROLE_LABEL[user.role];

  return (
    <div className="min-h-svh bg-background text-foreground print:min-h-0 print:bg-white">
      <AppSidebar
        role={user.role}
        studentType={user.studentProfile?.studentType}
        name={user.fullName}
        subtitle={subtitle}
        mode={mode}
      />

      {/*
        Default size for every page is sized for the minimized sidebar (md:ml-16).
        The sidebar is an overlay that hides what is under it in automatic mode,
        except in extended mode where it adjusts the page margin (md:ml-64) for visibility.
      */}
      <div
        className={cn(
          // pb-20 leaves room under the last thing on a page for the Ask No'ta button.
          "flex min-h-svh min-w-0 flex-col gap-6 p-4 pb-20 sm:px-8 sm:pt-7 sm:pb-20 transition-[margin] duration-200 ease-in-out",
          mode === "extended" ? "md:ml-64" : "md:ml-16",
          "print:min-h-0 print:p-0 print:m-0 print:ml-0 print:gap-4",
        )}
      >
        <AppHeader
          firstName={user.fullName.split(" ")[0] ?? user.fullName}
          isDashboard={false}
          menu={
            <MobileNav
              role={user.role}
              studentType={user.studentProfile?.studentType}
              name={user.fullName}
              subtitle={subtitle}
            />
          }
        />
        {/* Keyed by section (e.g. /advisor/students), so the entrance plays when the sidebar changes page, not within one. */}
        <main
          key={pathname.startsWith(MESSAGES_PATH) ? MESSAGES_PATH : pathname.split("/").slice(0, 3).join("/")}
          className="flex min-w-0 flex-1 flex-col motion-safe:animate-page-in"
        >
          <React.Fragment key={outletRefreshKey}>
            <Outlet />
          </React.Fragment>
        </main>
      </div>
      <AssistantDock
        role={user.role}
        studentType={user.studentProfile?.studentType}
        firstName={user.fullName.split(" ")[0] ?? user.fullName}
      />
    </div>
  );
}

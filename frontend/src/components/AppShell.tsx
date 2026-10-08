import { Outlet } from "react-router";

import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABEL, type AuthUser } from "@/lib/auth-types";

function getSubtitle(user: AuthUser) {
  const profile = user.studentProfile;
  return profile
    ? `Semester ${profile.currentSemester} · ${profile.major}`
    : ROLE_LABEL[user.role];
}

/** Sidebar + header layout for every logged-in page. */
export function AppShell() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const subtitle = getSubtitle(user);

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <AppSidebar
        role={user.role}
        studentType={user.studentProfile?.studentType}
        name={user.fullName}
        subtitle={subtitle}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:px-8 sm:py-7 print:p-0">
        <AppHeader
          firstName={user.fullName.split(" ")[0] ?? user.fullName}
          subtitle={subtitle}
          onLogout={logout}
        />
        <MobileNav
          role={user.role}
          studentType={user.studentProfile?.studentType}
        />
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

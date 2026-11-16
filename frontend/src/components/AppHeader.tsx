import { useLocation } from "react-router";

import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";
import { NotificationMenu } from "@/features/notifications";
import { PROFILE_ROUTE } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  firstName: string;
  /** The greeting is only for the dashboard; other pages have their own heading. */
  isDashboard: boolean;
  onLogout: () => void;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

/**
 * The dashboard greeting and top-right actions. On small screens the sidebar is
 * hidden, so the header also carries the logo, notifications, and logout there.
 */
export function AppHeader({ firstName, isDashboard, onLogout }: AppHeaderProps) {
  const { pathname } = useLocation();
  const isProfilePage = pathname === PROFILE_ROUTE;

  return (
    <header
      className={cn(
        "flex shrink-0 items-center justify-between gap-4 print:hidden",
        !isDashboard && "md:hidden",
      )}
    >
      <div className="min-w-0">
        <Logo className={cn("text-2xl md:hidden", isDashboard && "mb-3 block")} />
        {isDashboard && (
          <h1 className="font-heading text-2xl leading-tight font-semibold sm:text-[30px]">
            {greeting()}, {firstName}
          </h1>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <NotificationMenu side="bottom" className="md:hidden" />
        {!isProfilePage && <LogoutButton onLogout={onLogout} />}
      </div>
    </header>
  );
}

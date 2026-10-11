import { Bell } from "lucide-react";
import { Link } from "react-router";

import { Logo } from "@/components/Logo";
import { UnreadBadge } from "@/components/UnreadBadge";
import { SettingsMenu } from "@/components/SettingsMenu";
import { Button } from "@/components/ui/button";
import { NOTIFICATIONS_ROUTE } from "@/lib/navigation";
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
 * The dashboard greeting. On small screens the sidebar is hidden, so the header
 * also carries the logo and the settings menu there.
 */
export function AppHeader({ firstName, isDashboard, onLogout }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "flex shrink-0 items-center justify-between gap-4",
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
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label="Notifications"
          render={<Link to={NOTIFICATIONS_ROUTE} />}
          className="relative md:hidden"
        >
          <Bell aria-hidden="true" />
          <UnreadBadge />
        </Button>
        <SettingsMenu side="bottom" onLogout={onLogout} className="md:hidden" />
      </div>
    </header>
  );
}

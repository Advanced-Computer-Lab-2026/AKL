import type * as React from "react";

import { Logo } from "@/components/Logo";
import { NotificationMenu } from "@/features/notifications";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  firstName: string;
  /** The greeting is only for the dashboard; other pages have their own heading. */
  isDashboard: boolean;
  /** The phone menu button, shown before the logo. */
  menu?: React.ReactNode;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

/**
 * The dashboard greeting. On small screens the sidebar is hidden, so the header
 * also carries the logo and notifications there.
 */
export function AppHeader({ firstName, isDashboard, menu }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "flex shrink-0 items-center justify-between gap-4 print:hidden",
        // On phones it stays at the top while scrolling.
        "sticky top-0 z-30 -mx-4 -mt-4 bg-background/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:-mx-8 sm:-mt-7 sm:px-8 md:static md:m-0 md:bg-transparent md:p-0 md:backdrop-blur-none",
        !isDashboard && "md:hidden",
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {menu && <div className="-ml-2 md:hidden">{menu}</div>}
        <Logo
          className={cn("text-2xl md:hidden", isDashboard && "mb-3 block")}
        />
        {isDashboard && (
          <h1 className="font-heading text-2xl leading-tight font-semibold sm:text-[30px]">
            {greeting()}, {firstName}
          </h1>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <NotificationMenu side="bottom" className="md:hidden" />
      </div>
    </header>
  );
}

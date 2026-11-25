import * as React from "react";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export interface LogoutButtonProps {
  onLogout?: () => void;
  className?: string;
  iconOnly?: boolean;
}

/**
 * Direct logout button that terminates the session immediately without a yes/no dialog.
 */
export function LogoutButton({
  onLogout,
  className,
  iconOnly = false,
}: LogoutButtonProps) {
  const { logout } = useAuth();
  const handleLogout = onLogout ?? logout;

  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={handleLogout}
        aria-label="Log out"
        title="Log out"
        className={cn(
          "relative shrink-0 cursor-pointer text-sidebar-foreground transition-colors hover:text-failed",
          className,
        )}
      >
        <LogOut className="size-5 shrink-0" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="default"
      onClick={handleLogout}
      aria-label="Log out"
      title="Log out"
      className={cn(
        "h-11 cursor-pointer gap-2.5 rounded-lg bg-failed px-6 text-base font-semibold text-failed-foreground shadow-xs hover:bg-failed/90 focus-visible:ring-failed/40",
        className,
      )}
    >
      <LogOut className="size-5 shrink-0" aria-hidden="true" />
      <span>Log out</span>
    </Button>
  );
}

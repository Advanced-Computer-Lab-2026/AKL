import { LogOut } from "lucide-react";

import { Logo } from "@/components/Logo";
import { PaletteSwitcher } from "@/components/PaletteSwitcher";
import { Button } from "@/components/ui/button";

interface AppHeaderProps {
  firstName: string;
  subtitle: string;
  showGreeting: boolean;
  onLogout: () => void;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function AppHeader({
  firstName,
  subtitle,
  showGreeting,
  onLogout,
}: AppHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <Logo className="mb-3 block text-2xl md:hidden" />
        {showGreeting && (
          <h1 className="font-heading text-2xl leading-tight font-semibold sm:text-[30px]">
            {greeting()}, {firstName}
          </h1>
        )}
        <p className="text-[15px] text-muted-foreground">
          {showGreeting && (
            <>
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
              {" · "}
            </>
          )}
          {subtitle}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <PaletteSwitcher />
        <Button variant="outline" size="lg" onClick={onLogout}>
          <LogOut />
          Log out
        </Button>
      </div>
    </header>
  );
}

import { LogOut } from "lucide-react";

import { Logo } from "@/components/Logo";
import { PaletteSwitcher } from "@/components/PaletteSwitcher";
import { Button } from "@/components/ui/button";

interface AppHeaderProps {
  firstName: string;
  subtitle: string;
  onLogout: () => void;
}

export function AppHeader({ firstName, subtitle, onLogout }: AppHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <Logo className="mb-3 block text-2xl md:hidden" />
        <h1 className="font-heading text-2xl leading-tight font-semibold sm:text-3xl">
          Welcome back, {firstName}
        </h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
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

import { useAuth } from "@/hooks/useAuth";

interface DashboardHeaderProps {
  /** "Thursday, 26 November · Week 11 of 14" */
  subtitle: string;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function DashboardHeader({ subtitle }: DashboardHeaderProps) {
  const { user } = useAuth();
  const firstName = user?.fullName.split(" ")[0] ?? "";

  return (
    <header className="flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="font-heading text-3xl font-semibold">
          {greeting()}, {firstName}
        </h1>
        <p className="text-base text-muted-foreground tabular-nums">
          {subtitle}
        </p>
      </div>
    </header>
  );
}

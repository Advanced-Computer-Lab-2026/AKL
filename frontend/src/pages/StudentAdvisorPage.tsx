import { AssignedAdvisorCard } from "@/features/advisor-management";

export function StudentAdvisorPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">My assigned advisor</h1>
        <p className="mt-1 text-muted-foreground">
          View the advisor assigned to your academic profile.
        </p>
      </header>

      <div>
        <AssignedAdvisorCard />
      </div>
    </div>
  );
}

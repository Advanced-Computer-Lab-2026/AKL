import { SectionCard } from "@/components/SectionCard";
import { AdvisorAddForm } from "@/features/advisor-management";
import { AdvisorRemoveForm } from "@/features/advisor-management";
import { StudentAssignmentPage } from "@/pages/StudentAssignmentPage";

export function AdvisorManagementPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Advisor Management
        </h1>
        <p className="mt-1 text-muted-foreground">
          Add or remove advisors from the advising system.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <SectionCard title="Add advisor">
          <AdvisorAddForm />
        </SectionCard>

        <SectionCard title="Remove advisor">
          <AdvisorRemoveForm />
        </SectionCard>
      </div>

      <StudentAssignmentPage />
    </div>
  );
}

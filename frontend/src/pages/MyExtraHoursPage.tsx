import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { MyExtraHoursView } from "@/features/extra-hours";
import { useAuth } from "@/hooks/useAuth";

/** #88: an advising student's approved extra-hours requests and what they cost. */
export function MyExtraHoursPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info">
        Extra hours are available to advising students.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Extra hours"
        description="Extra credit hours your coordinator approved, with each course's hours, price and total cost."
      />
      <MyExtraHoursView />
    </div>
  );
}

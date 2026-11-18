import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { MyPlanView } from "@/features/graduation-plans";
import { useAuth } from "@/hooks/useAuth";

/** Req 114: an advising student's accepted graduation plan. */
export function MyGraduationPlanPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info">
        Graduation plans are available to advising students.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Graduation plan"
        description="The courses your advisor planned for you to graduate within a year, term by term."
      />
      <MyPlanView />
    </div>
  );
}

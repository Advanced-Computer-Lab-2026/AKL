import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { MyExitExams, MyPlanView } from "@/features/graduation-plans";
import { useAuth } from "@/hooks/useAuth";

/** Req 114: an advising student's accepted graduation plan; Req 115: their exit-exam requests. */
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
        description="The courses your advisor planned for you, term by term, until you graduate."
      />
      <MyPlanView />
      <MyExitExams />
    </div>
  );
}

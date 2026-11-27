import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { MyExitExams, MyPlanView } from "@/features/graduation-plans";
import { useAuth } from "@/hooks/useAuth";

/** Req 114: an advising student's accepted graduation plan; Req 115: their exit-exam requests. */
export function MyGraduationPlanPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Graduation plan"
        description="The courses your advisor planned for you, term by term, until you graduate."
      />
      {user?.studentProfile?.studentType !== "ADVISING" ? (
        <ListPanel title="Your graduation plan" className="flex-1">
          <ListEmptyState
            size="page"
            message="Graduation plans are available to advising students."
          />
        </ListPanel>
      ) : (
        <>
          <MyPlanView />
          <MyExitExams />
        </>
      )}
    </div>
  );
}

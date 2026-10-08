import { Alert } from "@/components/Alert";
import { AcademicHistoryView } from "@/features/academic-history";
import { useAuth } from "@/hooks/useAuth";

export function MyAcademicHistoryPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info" className="max-w-xl">
        Academic history is available to advising students.
      </Alert>
    );
  }

  return <AcademicHistoryView target={{ kind: "self" }} />;
}

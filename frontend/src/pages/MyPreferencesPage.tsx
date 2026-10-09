import { Alert } from "@/components/Alert";
import { MyPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";

export function MyPreferencesPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info" className="max-w-xl">
        Scheduling preferences are available to advising students.
      </Alert>
    );
  }

  return <MyPreferencesView />;
}

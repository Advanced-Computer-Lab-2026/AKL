import { Alert } from "@/components/Alert";
import {
  AdvisingDashboard,
  NormalDashboard,
} from "@/features/student-dashboard";
import { useAuth } from "@/hooks/useAuth";

export function StudentDashboardPage() {
  const { user } = useAuth();
  const profile = user?.studentProfile;

  if (!profile) {
    return (
      <Alert>
        Your student profile isn&apos;t available. Please contact your
        coordinator.
      </Alert>
    );
  }

  return profile.studentType === "NORMAL" ? (
    <NormalDashboard />
  ) : (
    <AdvisingDashboard profile={profile} />
  );
}

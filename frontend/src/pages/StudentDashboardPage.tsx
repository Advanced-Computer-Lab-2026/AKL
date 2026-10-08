import { Alert } from "@/components/Alert";
import { AdvisingCard, StudentProfileCard } from "@/features/student-profile";
import { WeekScheduleCard } from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

export function StudentDashboardPage() {
  const { user } = useAuth();
  const profile = user?.studentProfile;

  if (!user || !profile) {
    return (
      <Alert>
        Your student profile isn't available. Please contact your coordinator.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <WeekScheduleCard />
      <StudentProfileCard
        fullName={user.fullName}
        email={user.email}
        profile={profile}
      />
      {profile.studentType === "ADVISING" && (
        <AdvisingCard
          reason={profile.advisingReason}
          advisor={profile.assignedAdvisor}
        />
      )}
    </div>
  );
}

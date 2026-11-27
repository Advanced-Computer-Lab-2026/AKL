import { StaffProfileView, StudentProfileView } from "@/features/student-profile";
import { useAuth } from "@/hooks/useAuth";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";

export function Profile() {
  const { user } = useAuth();
  const goBack = useBackNavigation(user ? ROLE_HOME[user.role] : "/");

  if (!user) return null;

  if (user.studentProfile) {
    return (
      <StudentProfileView
        user={user}
        profile={user.studentProfile}
        onBack={goBack}
      />
    );
  }

  return <StaffProfileView user={user} />;
}

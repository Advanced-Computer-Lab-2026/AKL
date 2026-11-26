import {
  StaffProfileView,
  StudentProfileView,
} from "@/features/student-profile";
import { useAuth } from "@/hooks/useAuth";

export function Profile() {
  const { user } = useAuth();
  if (!user) return null;

  return user.studentProfile ? (
    <StudentProfileView user={user} profile={user.studentProfile} />
  ) : (
    <StaffProfileView user={user} />
  );
}

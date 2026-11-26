import { PageHeader } from "@/components/PageHeader";
import { useRegisteredCourses } from "@/features/student-courses";
import type { AuthUser, StudentProfile } from "@/lib/auth-types";

import { formatMajor } from "../labels";
import { CreditsValue } from "./CreditsValue";
import { IdentityCard } from "./IdentityCard";
import { ProfileCard } from "./ProfileCard";
import { NotStored } from "./NotStored";
import { ProfileLayout } from "./ProfileLayout";
import { StandingBadge } from "./StandingBadge";

const CHIP =
  "rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground tabular-nums";

interface StudentProfileViewProps {
  user: AuthUser;
  profile: StudentProfile;
  onBack?: () => void;
}

export function StudentProfileView({
  user,
  profile,
  onBack,
}: StudentProfileViewProps) {
  const courses = useRegisteredCourses();
  const thisTerm =
    courses.state.status === "ready"
      ? `${courses.state.data.courses.length} courses · ${courses.state.data.totalCreditHours} credits`
      : "—";

  return (
    <ProfileLayout
      isStudent
      description="Your details, academic record and preferences"
      identity={
        <IdentityCard
          name={user.fullName}
          subtitle={`${formatMajor(profile.major)} · Year ${Math.ceil(profile.currentSemester / 2)}`}
        >
          <span className={CHIP}>Student ID {profile.studentId}</span>
          <span className={CHIP}>Faculty of {profile.faculty}</span>
          <StandingBadge standing={profile.academicStanding} />
        </IdentityCard>
      }
    >
      <ProfileCard
        title="Personal details"
        rows={[
          { label: "University email", value: user.email },
          { label: "Phone", value: <NotStored /> },
          { label: "Emergency contact", value: <NotStored /> },
        ]}
      />
      <ProfileCard
        title="Academic"
        rows={[
          { label: "Major", value: formatMajor(profile.major) },
          ...(profile.studentType === "ADVISING"
            ? [
                {
                  label: "Academic advisor",
                  value: profile.assignedAdvisor?.fullName ?? "Not assigned",
                },
              ]
            : []),
          {
            label: "Credits completed",
            value:
              profile.studentType === "ADVISING" ? (
                <CreditsValue />
              ) : (
                <NotStored />
              ),
          },
          { label: "This term", value: thisTerm },
        ]}
      />
    </ProfileLayout>
  );
}

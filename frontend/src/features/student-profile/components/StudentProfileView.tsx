import { useRegisteredCourses } from "@/features/student-courses";
import type { AuthUser, StudentProfile } from "@/lib/auth-types";

import { formatMajor } from "../labels";
import { CreditsValue } from "./CreditsValue";
import { IdentityCard } from "./IdentityCard";
import { MyCoursesCard } from "./MyCoursesCard";
import { ProfileCard } from "./ProfileCard";
import { ProfilePreferencesCard } from "./ProfilePreferencesCard";

/** The draft's rows that Jadwal stores nothing for. */
const NOT_STORED = <span className="text-muted-foreground">Not on record</span>;

interface StudentProfileViewProps {
  user: AuthUser;
  profile: StudentProfile;
}

export function StudentProfileView({ user, profile }: StudentProfileViewProps) {
  const courses = useRegisteredCourses();
  const thisTerm =
    courses.state.status === "ready"
      ? `${courses.state.data.courses.length} courses · ${courses.state.data.totalCreditHours} credits`
      : "—";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-4">
        <div className="flex-1">
          <h1 className="font-heading text-3xl font-semibold">Profile</h1>
          <p className="text-base text-muted-foreground">
            Your details, academic record and preferences
          </p>
        </div>
        {/* Profiles are read-only: there is no edit endpoint. */}
        <button
          type="button"
          disabled
          title="Editing your profile isn't available yet"
          className="h-11 cursor-not-allowed rounded-container border border-foreground px-5 text-sm font-semibold"
        >
          Edit profile
        </button>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <IdentityCard user={user} profile={profile} />
          <div className="grid flex-1 gap-6 md:grid-cols-2">
            <ProfileCard
              title="Personal details"
              rows={[
                { label: "University email", value: user.email },
                { label: "Phone", value: NOT_STORED },
                { label: "Campus", value: NOT_STORED },
                { label: "Emergency contact", value: NOT_STORED },
              ]}
            />
            <ProfileCard
              title="Academic"
              rows={[
                { label: "Major", value: formatMajor(profile.major) },
                {
                  label: "Academic advisor",
                  value: profile.assignedAdvisor?.fullName ?? "Not assigned",
                },
                {
                  label: "Credits completed",
                  value:
                    profile.studentType === "ADVISING" ? (
                      <CreditsValue />
                    ) : (
                      NOT_STORED
                    ),
                },
                { label: "This term", value: thisTerm },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <ProfilePreferencesCard />
          <MyCoursesCard courses={courses} />
        </div>
      </div>
    </div>
  );
}

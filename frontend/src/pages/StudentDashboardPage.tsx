import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { buttonVariants } from "@/components/ui/button";
import { AdvisingCard, StudentProfileCard } from "@/features/student-profile";
import { useAuth } from "@/hooks/useAuth";
import { MY_ACADEMIC_HISTORY_PATH } from "@/lib/routes";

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
      <StudentProfileCard
        fullName={user.fullName}
        email={user.email}
        profile={profile}
      />
      {profile.studentType === "ADVISING" && (
        <>
          {profile.academicStanding === "PROBATION" &&
            (profile.consecutiveProbationSemesters ?? 0) >= 2 && (
              <Alert>
                Academic Probation Warning: You have remained on academic
                probation for {profile.consecutiveProbationSemesters} consecutive
                semesters. Remaining on probation in the following semester may
                result in academic termination. Please check your GUC email (
                {user.email}) and meet with your assigned academic advisor.
              </Alert>
            )}
          <AdvisingCard
            reason={profile.advisingReason}
            advisor={profile.assignedAdvisor}
          />
          <Link
            to={MY_ACADEMIC_HISTORY_PATH}
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "self-start",
            })}
          >
            View my academic history
            <ArrowRight />
          </Link>
        </>
      )}
    </div>
  );
}

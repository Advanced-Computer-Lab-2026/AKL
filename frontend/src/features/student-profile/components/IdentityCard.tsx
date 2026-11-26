import { SectionCard } from "@/components/SectionCard";
import type { AuthUser, StudentProfile } from "@/lib/auth-types";
import { initials } from "@/lib/initials";

import { formatMajor } from "../labels";
import { StandingBadge } from "./StandingBadge";

const CHIP =
  "rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground tabular-nums";

interface IdentityCardProps {
  user: AuthUser;
  profile: StudentProfile;
}

export function IdentityCard({ user, profile }: IdentityCardProps) {
  return (
    <SectionCard>
      <div className="flex flex-wrap items-center gap-5">
        <span
          aria-hidden="true"
          className="flex size-22 shrink-0 items-center justify-center rounded-full bg-course-1 text-3xl font-semibold text-course-1-foreground"
        >
          {initials(user.fullName)}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="font-heading text-3xl font-semibold">
            {user.fullName}
          </h2>
          <p className="text-base">
            {formatMajor(profile.major)} · Year{" "}
            {Math.ceil(profile.currentSemester / 2)}
          </p>
          <div className="flex flex-wrap gap-2">
            <span className={CHIP}>Student ID {profile.studentId}</span>
            <span className={CHIP}>Faculty of {profile.faculty}</span>
            <StandingBadge standing={profile.academicStanding} />
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

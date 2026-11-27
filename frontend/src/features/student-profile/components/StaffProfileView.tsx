import { type AuthUser, ROLE_LABEL, type Role } from "@/lib/auth-types";

import { IdentityCard } from "./IdentityCard";
import { NotStored } from "./NotStored";
import { ProfileCard } from "./ProfileCard";
import { ProfileLayout } from "./ProfileLayout";

const CHIP =
  "rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground tabular-nums";

const ROLE_SCOPE: Record<Role, string> = {
  STUDENT: "Student portal",
  ADVISOR: "Advising students, schedules & graduation plans",
  COORDINATOR: "Schedules, student requests & advisor assignments",
  ADMINISTRATOR: "Academic terms, courses, offerings & settlements",
};

/** The profile of an advisor, coordinator or administrator, matching StudentProfileView. */
export function StaffProfileView({ user }: { user: AuthUser }) {
  const roleLabel = ROLE_LABEL[user.role];

  return (
    <ProfileLayout
      description="Your details, account role and preferences"
      identity={
        <IdentityCard name={user.fullName} subtitle={`${roleLabel} · GUC`}>
          <span className={CHIP}>{roleLabel}</span>
          <span className={CHIP}>
            {user.isActive ? "Active account" : "Inactive account"}
          </span>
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
        title="Account"
        rows={[
          { label: "Role", value: roleLabel },
          {
            label: "Account status",
            value: user.isActive ? "Active" : "Inactive",
          },
          { label: "Workspace scope", value: ROLE_SCOPE[user.role] },
        ]}
      />
    </ProfileLayout>
  );
}

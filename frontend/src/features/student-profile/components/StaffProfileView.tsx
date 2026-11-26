import { type AuthUser, ROLE_LABEL } from "@/lib/auth-types";

import { IdentityCard } from "./IdentityCard";
import { NotStored } from "./NotStored";
import { ProfileCard } from "./ProfileCard";
import { ProfileLayout } from "./ProfileLayout";

/** The profile of an advisor, coordinator or administrator. */
export function StaffProfileView({ user }: { user: AuthUser }) {
  return (
    <ProfileLayout
      description="Your details and preferences"
      identity={
        <IdentityCard name={user.fullName} subtitle={ROLE_LABEL[user.role]} />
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
        rows={[{ label: "Role", value: ROLE_LABEL[user.role] }]}
      />
    </ProfileLayout>
  );
}

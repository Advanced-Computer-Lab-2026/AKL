import { SectionCard } from "@/components/SectionCard";
import { PreferencesSection } from "@/features/preferences";
import { ProfileField, StudentProfileView } from "@/features/student-profile";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABEL } from "@/lib/auth-types";

export function Profile() {
  const { user } = useAuth();
  if (!user) return null;

  if (user.studentProfile) {
    return <StudentProfileView user={user} profile={user.studentProfile} />;
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <h1 className="font-heading text-3xl font-semibold">My Profile</h1>
      <SectionCard title="Account">
        <dl className="grid sm:grid-cols-2 sm:gap-x-8">
          <ProfileField label="Full name">{user.fullName}</ProfileField>
          <ProfileField label="GUC email">{user.email}</ProfileField>
          <ProfileField label="Role">{ROLE_LABEL[user.role]}</ProfileField>
        </dl>
      </SectionCard>
      <PreferencesSection />
    </div>
  );
}

import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { PreferencesSection } from "@/features/preferences";
import { ProfileField, StudentProfileView } from "@/features/student-profile";
import { useAuth } from "@/hooks/useAuth";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth-types";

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

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="My Profile" onBack={goBack} backLabel="Back" />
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

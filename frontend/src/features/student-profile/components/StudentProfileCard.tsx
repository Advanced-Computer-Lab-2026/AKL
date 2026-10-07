import { SectionCard } from "@/components/SectionCard";
import type { StudentProfile } from "@/lib/auth-types";

import {
  STUDENT_TYPE_LABEL,
  formatGpa,
  formatMajor,
  formatScheduleStatus,
} from "../labels";
import { ProfileField } from "./ProfileField";
import { StandingBadge } from "./StandingBadge";

interface StudentProfileCardProps {
  fullName: string;
  email: string;
  profile: StudentProfile;
}

export function StudentProfileCard({
  fullName,
  email,
  profile,
}: StudentProfileCardProps) {
  return (
    <SectionCard
      title="My profile"
      aside={<StandingBadge standing={profile.academicStanding} />}
    >
      <dl className="grid sm:grid-cols-2 sm:gap-x-8">
        <ProfileField label="Full name">{fullName}</ProfileField>
        <ProfileField label="GUC email">{email}</ProfileField>
        <ProfileField label="Student ID">{profile.studentId}</ProfileField>
        <ProfileField label="Student type">
          {STUDENT_TYPE_LABEL[profile.studentType]}
        </ProfileField>
        <ProfileField label="Faculty">{profile.faculty}</ProfileField>
        <ProfileField label="Major">{formatMajor(profile.major)}</ProfileField>
        <ProfileField label="Current semester">
          {profile.currentSemester}
        </ProfileField>
        <ProfileField label="Study group">{profile.studyGroup}</ProfileField>
        <ProfileField label="GPA">{formatGpa(profile.gpa)}</ProfileField>
        <ProfileField label="Academic standing">
          <StandingBadge standing={profile.academicStanding} />
        </ProfileField>
        <ProfileField label="Schedule status">
          {formatScheduleStatus(profile.scheduleStatus)}
        </ProfileField>
      </dl>
    </SectionCard>
  );
}

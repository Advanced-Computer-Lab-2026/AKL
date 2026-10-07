import { SectionCard } from "@/components/SectionCard";
import type { AssignedAdvisor } from "@/lib/auth-types";

import { formatAdvisingReason } from "../labels";
import { ProfileField } from "./ProfileField";

interface AdvisingCardProps {
  reason: string | undefined;
  advisor: AssignedAdvisor | null | undefined;
}

export function AdvisingCard({ reason, advisor }: AdvisingCardProps) {
  return (
    <SectionCard title="Advising">
      <dl className="grid sm:grid-cols-2 sm:gap-x-8">
        <ProfileField label="Advising reason">
          {formatAdvisingReason(reason)}
        </ProfileField>
        <ProfileField label="Assigned advisor">
          {advisor ? (
            <>
              <span className="block font-semibold">{advisor.fullName}</span>
              <a
                href={`mailto:${advisor.email}`}
                className="text-sm underline-offset-4 hover:underline"
              >
                {advisor.email}
              </a>
            </>
          ) : (
            <span className="text-muted-foreground">Not assigned yet</span>
          )}
        </ProfileField>
      </dl>
    </SectionCard>
  );
}

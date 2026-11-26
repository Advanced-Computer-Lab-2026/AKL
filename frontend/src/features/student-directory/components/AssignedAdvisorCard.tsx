import { Mail } from "lucide-react";

import { SectionCard } from "@/components/SectionCard";
import { initials } from "@/lib/initials";

import type { DirectoryStudentProfile } from "../api";

interface AssignedAdvisorCardProps {
  advisor: DirectoryStudentProfile["assignedAdvisor"];
}

export function AssignedAdvisorCard({ advisor }: AssignedAdvisorCardProps) {
  return (
    <SectionCard title="Assigned advisor">
      {advisor ? (
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pill font-semibold text-pill-foreground"
          >
            {initials(advisor.fullName)}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{advisor.fullName}</p>
            <a
              href={`mailto:${advisor.email}`}
              className="inline-flex items-center gap-1.5 rounded-sm text-sm break-all text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Mail aria-hidden="true" className="size-3.5 shrink-0" />
              {advisor.email}
            </a>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground">Not assigned</p>
      )}
    </SectionCard>
  );
}

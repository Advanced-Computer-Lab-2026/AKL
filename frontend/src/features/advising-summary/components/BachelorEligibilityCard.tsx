import { BachelorMissingCourses } from "@/components/BachelorMissingCourses";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import type { BachelorProject } from "../types";

interface BachelorEligibilityCardProps {
  project: BachelorProject;
}

/** Eligibility, the courses that decide it, then why (Req 59). */
export function BachelorEligibilityCard({
  project,
}: BachelorEligibilityCardProps) {
  return (
    <SectionCard
      title="Bachelor project"
      aside={
        <StatusPill tone={project.isEligible ? "on" : "off"}>
          {project.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
      }
    >
      <div className="flex flex-col gap-2">
        {project.isEligible && project.summary && (
          <p className="text-sm text-muted-foreground">{project.summary}</p>
        )}
        <BachelorMissingCourses
          eligibility={project}
          showAllowedFailed
          compact
        />
      </div>
    </SectionCard>
  );
}

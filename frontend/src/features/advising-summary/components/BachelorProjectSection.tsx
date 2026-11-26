import { BachelorMissingCourses } from "@/components/BachelorMissingCourses";
import { StatusPill } from "@/components/StatusPill";

import type { BachelorProject } from "../types";

interface BachelorProjectSectionProps {
  project: BachelorProject;
}

/**
 * Whether the student may take the bachelor project (Req 59): one label, how
 * far along they are, and any missing or failed courses shown as tags.
 */
export function BachelorProjectSection({
  project,
}: BachelorProjectSectionProps) {
  return (
    <section
      aria-labelledby="bachelor-project-heading"
      className="flex flex-col gap-3 rounded-xl bg-muted px-4 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="bachelor-project-heading"
          className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
        >
          Bachelor project
        </h3>
        <StatusPill tone={project.isEligible ? "on" : "off"}>
          {project.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
      </div>

      {project.isEligible && project.summary && (
        <p className="text-sm">{project.summary}</p>
      )}

      <BachelorMissingCourses eligibility={project} showAllowedFailed />
    </section>
  );
}

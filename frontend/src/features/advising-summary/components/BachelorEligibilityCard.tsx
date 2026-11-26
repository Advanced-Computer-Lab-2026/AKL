import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import { requirementItems } from "../requirements";
import type { BachelorProject } from "../types";
import { RequirementList } from "./RequirementList";

interface BachelorEligibilityCardProps {
  project: BachelorProject;
}

/** Eligibility, the courses that decide it, then why (Req 59). */
export function BachelorEligibilityCard({
  project,
}: BachelorEligibilityCardProps) {
  const notes =
    project.isEligible && project.summary ? [project.summary] : project.reasons;

  return (
    <SectionCard
      title="Bachelor project"
      aside={
        <StatusPill tone={project.isEligible ? "on" : "off"}>
          {project.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
      }
    >
      <RequirementList items={requirementItems(project)} />
      {notes.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 border-t border-border pt-3 text-sm text-muted-foreground">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

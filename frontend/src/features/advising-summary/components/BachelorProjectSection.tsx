import { ProgressBar } from "@/components/ProgressBar";
import { StatusPill } from "@/components/StatusPill";

import type { BachelorProject } from "../types";
import { RequirementList, type RequirementItem } from "./RequirementList";

interface BachelorProjectSectionProps {
  project: BachelorProject;
}

/** What is left first (crosses), then what is done (ticks). */
function requirementItems(project: BachelorProject): RequirementItem[] {
  const english = project.english.map((course) => ({
    code: course.code,
    name: course.isMissingFromCatalogue ? "not in the catalogue" : course.name,
    isComplete: course.isComplete,
  }));
  return [
    ...project.failedCourses.map((course) => ({
      ...course,
      isComplete: false,
      note: "failed",
    })),
    ...project.notCompletedCourses.map((course) => ({
      ...course,
      isComplete: false,
    })),
    ...english.filter((course) => !course.isComplete),
    ...english.filter((course) => course.isComplete),
  ];
}

/**
 * Whether the student may take the bachelor project (Req 59): one label, how
 * far along they are, and the courses that matter, each ticked or crossed.
 */
export function BachelorProjectSection({
  project,
}: BachelorProjectSectionProps) {
  const failed = project.failedCourses.length;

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

      <div className="flex items-center gap-3">
        <ProgressBar
          value={project.completedCount}
          max={project.totalCount}
          label="Courses completed"
          className="h-2 flex-1 bg-card"
        />
        <span className="text-sm whitespace-nowrap tabular-nums">
          {project.completedCount} / {project.totalCount} courses
        </span>
      </div>

      {failed > 0 && (
        <p className="text-sm text-muted-foreground">
          {failed > project.maxFailedAllowed
            ? `${failed} failed courses; at most ${project.maxFailedAllowed} are allowed.`
            : `${failed} of ${project.maxFailedAllowed} allowed failed courses.`}
        </p>
      )}

      <RequirementList items={requirementItems(project)} />
    </section>
  );
}

import { Check, X } from "lucide-react";

import { StatusPill } from "@/components/StatusPill";

import type { BachelorProject } from "../types";
import { CourseList } from "./CourseList";

interface BachelorProjectSectionProps {
  project: BachelorProject;
}

/** Whether the student may take the bachelor project, and what is missing if not (Req 59). */
export function BachelorProjectSection({
  project,
}: BachelorProjectSectionProps) {
  return (
    <section
      aria-labelledby="bachelor-project-heading"
      className="flex flex-col gap-3 rounded-xl bg-muted px-4 py-4"
    >
      <h3
        id="bachelor-project-heading"
        className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        Bachelor project
      </h3>

      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={project.isEligible ? "on" : "off"}>
          {project.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
        <span className="text-sm text-muted-foreground tabular-nums">
          {project.completedCount} of {project.totalCount} courses complete
        </span>
      </div>

      {project.isEligible && project.summary && (
        <p className="text-sm">{project.summary}</p>
      )}
      {project.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-sm">
          {project.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      {project.english.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold">English courses</h4>
          <ul className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {project.english.map((course) => (
              <li key={course.code} className="flex items-center gap-1.5">
                {course.isComplete ? (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <X
                    aria-hidden="true"
                    className="size-4 shrink-0 text-destructive"
                  />
                )}
                <span className="font-semibold tabular-nums">
                  {course.code}
                </span>
                <span className="text-muted-foreground">
                  {course.isComplete ? "complete" : "not complete"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CourseList
        title={`Failed, still to pass (${project.failedCourses.length} of ${project.maxFailedAllowed} allowed)`}
        courses={project.failedCourses}
      />
      <CourseList title="Not completed" courses={project.notCompletedCourses} />
    </section>
  );
}

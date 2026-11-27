import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchBachelorProject } from "../api";
import { BachelorProjectForm } from "./BachelorProjectForm";

interface BachelorProjectCardProps {
  /** The advising student's user id. */
  studentId: string;
  /** False when viewing a student assigned to another advisor (read-only). */
  canEdit?: boolean;
  /** Called after the project changed, so the page can refresh the hour limits. */
  onChanged?: () => void;
}

/**
 * Req 60: the bachelor project of an advising student, for the Advisor or
 * Coordinator building their draft. In the term it is taken, the courses taken
 * with it are extra hours. Hidden for a student who isn't eligible.
 */
export function BachelorProjectCard({
  studentId,
  canEdit = true,
  onChanged,
}: BachelorProjectCardProps) {
  const resource = useApiResource(fetchBachelorProject, studentId);

  // Nothing to set while the student isn't eligible. Why they aren't stays in
  // their details. A project already set keeps its card so it can be removed.
  if (
    resource.state.status === "ready" &&
    !resource.state.data.eligibility.isEligible &&
    !resource.state.data.project
  ) {
    return null;
  }

  return (
    <SectionCard title="Bachelor project">
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading the bachelor project"
      >
        {(state) => (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              In the term the project is taken, the student may take at most{" "}
              {state.limits.maxCore} core courses and{" "}
              {state.limits.maxHumanities} humanities (German, Seminar,
              Introduction to Management, Project Management) with it. These
              courses are extra hours: they need the coordinator&apos;s
              approval and a payment choice.
            </p>
            <BachelorProjectForm
              key={
                state.project
                  ? `${state.project.season} ${state.project.academicYear}`
                  : "none"
              }
              studentId={studentId}
              state={state}
              canEdit={canEdit}
              onChanged={() => {
                resource.reload();
                onChanged?.();
              }}
            />
          </div>
        )}
      </ResourceContent>
    </SectionCard>
  );
}

import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SelectField } from "@/components/SelectField";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { removeBachelorProject, saveBachelorProject } from "../api";
import type { BachelorProjectState, ProjectSeason } from "../types";

const SEASON_LABEL: Record<ProjectSeason, string> = {
  WINTER: "Winter",
  SPRING: "Spring",
};

interface BachelorProjectFormProps {
  studentId: string;
  state: BachelorProjectState;
  /** Called after the project was added, changed or removed. */
  onChanged: () => void;
}

/**
 * Req 60: add the bachelor project to an eligible student's schedule and choose
 * Winter or Spring, change the season, or remove it. A student who isn't
 * eligible sees what is missing instead. Give it a `key` of the saved season so
 * a reload starts from the saved value.
 */
export function BachelorProjectForm({
  studentId,
  state,
  onChanged,
}: BachelorProjectFormProps) {
  const { token } = useAuth();
  const { project, eligibility, canEdit } = state;
  const [season, setSeason] = React.useState<ProjectSeason | "">(
    project?.season ?? "",
  );
  const [isSaving, setIsSaving] = React.useState(false);
  const [isRemoving, setIsRemoving] = React.useState(false);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setIsSaving(true);
    try {
      await action();
      toast.success(success);
      setIsRemoving(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't save the change.",
      );
    } finally {
      setIsSaving(false);
      onChanged();
    }
  };

  const save = () => {
    if (!token || season === "") return;
    void run(
      () => saveBachelorProject(token, studentId, season),
      project
        ? `Season changed to ${SEASON_LABEL[season]}.`
        : `Bachelor project added for ${SEASON_LABEL[season]}.`,
    );
  };

  const remove = () => {
    if (!token) return;
    void run(
      () => removeBachelorProject(token, studentId),
      "Bachelor project removed.",
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={eligibility.isEligible ? "on" : "off"}>
          {eligibility.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
        {project && (
          <StatusPill tone="active">
            On the schedule · {SEASON_LABEL[project.season]}
          </StatusPill>
        )}
      </div>

      {eligibility.isEligible ? (
        <p className="text-sm">{eligibility.summary}</p>
      ) : (
        <ul className="list-disc pl-5 text-sm">
          {eligibility.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      {(eligibility.isEligible || project) && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <SelectField
              id="bachelor-season"
              label="Taken in"
              value={season}
              disabled={!canEdit || isSaving}
              onChange={(event) =>
                setSeason(event.target.value as ProjectSeason | "")
              }
            >
              <option value="">Choose a season</option>
              {state.seasons.map((option) => (
                <option key={option} value={option}>
                  {SEASON_LABEL[option]}
                </option>
              ))}
            </SelectField>
          </div>
          <Button
            size="lg"
            disabled={
              !canEdit ||
              isSaving ||
              season === "" ||
              season === project?.season
            }
            onClick={save}
          >
            {isSaving
              ? "Saving…"
              : project
                ? "Change season"
                : "Add to schedule"}
          </Button>
          {project && (
            <Button
              variant="outline"
              size="lg"
              disabled={!canEdit || isSaving}
              onClick={() => setIsRemoving(true)}
            >
              Remove project
            </Button>
          )}
        </div>
      )}

      {state.editBlock && (
        <p className="text-sm text-muted-foreground">{state.editBlock}</p>
      )}

      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title="Remove the bachelor project?"
        description="The student's credit-hour allowance is theirs again. Courses already added as extra hours stay on the schedule."
        confirmLabel="Remove project"
        isBusy={isSaving}
        onConfirm={remove}
      />
    </div>
  );
}

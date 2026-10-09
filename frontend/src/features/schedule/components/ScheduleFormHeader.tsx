import { useNavigate } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";

interface ScheduleFormHeaderProps {
  title: string;
  description: string;
  /** Where Cancel goes. */
  doneHref: string;
  /** Disables Save, e.g. while saving or when the picks clash. */
  isSaveDisabled: boolean;
  isSaving: boolean;
}

/** Page header of the group and template forms, with their Cancel and Save buttons. */
export function ScheduleFormHeader({
  title,
  description,
  doneHref,
  isSaveDisabled,
  isSaving,
}: ScheduleFormHeaderProps) {
  const navigate = useNavigate();
  return (
    <PageHeader
      title={title}
      description={description}
      action={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => void navigate(doneHref)}
          >
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isSaveDisabled}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      }
    />
  );
}

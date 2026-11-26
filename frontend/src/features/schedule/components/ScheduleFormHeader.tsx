import { useNavigate } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";

interface ScheduleFormHeaderProps {
  title: string;
  description?: string;
  /** Where Cancel goes. */
  doneHref: string;
  /** Disables Save, e.g. while saving or when the picks clash. */
  isSaveDisabled: boolean;
  isSaving: boolean;
  /** The Save button's text. */
  saveLabel?: string;
  /** Replaces Cancel's default of opening `doneHref`. */
  onCancel?: () => void;
  /** Shows a back link to this route above the title. */
  backHref?: string;
  /** Shows a back button above the title that runs this. */
  onBack?: () => void;
  backLabel?: string;
}

/** Page header of the group and template forms, with their Cancel and Save buttons. */
export function ScheduleFormHeader({
  title,
  description,
  doneHref,
  isSaveDisabled,
  isSaving,
  saveLabel = "Save",
  onCancel,
  backHref,
  onBack,
  backLabel,
}: ScheduleFormHeaderProps) {
  const navigate = useNavigate();
  return (
    <PageHeader
      title={title}
      description={description}
      backHref={backHref}
      onBack={onBack}
      backLabel={backLabel}
      action={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onCancel ?? (() => void navigate(doneHref))}
          >
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isSaveDisabled}>
            {isSaving ? "Saving…" : saveLabel}
          </Button>
        </div>
      }
    />
  );
}

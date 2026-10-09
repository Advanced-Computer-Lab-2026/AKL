import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { markScheduleReady } from "../api";

interface MarkReadyFormProps {
  studentId: string;
  /** Called once the draft is ready, so the schedule can reload. */
  onMarked: () => void;
}

/** Lets an advisor or coordinator release a completed draft to the student. */
export function MarkReadyForm({ studentId, onMarked }: MarkReadyFormProps) {
  const { token } = useAuth();
  const { isSaving, error, submit } = useFormSubmit();

  const handleClick = () => {
    if (!token) return;
    void submit(async () => {
      await markScheduleReady(token, studentId);
      onMarked();
    });
  };

  return (
    <SectionCard title="Release to the student" className="shrink-0">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Marks this draft Ready for Student Review so the student can see it.
          Every course needs its lecture, tutorial and lab slots, with no
          overlaps.
        </p>
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div>
          <Button onClick={handleClick} disabled={isSaving}>
            {isSaving ? "Marking…" : "Mark ready for student review"}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

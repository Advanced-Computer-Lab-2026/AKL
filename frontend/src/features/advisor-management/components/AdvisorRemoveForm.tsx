import * as React from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { removeAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

export function AdvisorRemoveForm() {
  const { token } = useAuth();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);
  /** Set once the server says this advisor still has students; the next confirm is the "are you sure". */
  const [studentCount, setStudentCount] = React.useState(0);

  const handleRemove = async () => {
    const force = studentCount > 0;
    const emailTrimmed = email.trim();
    if (!emailTrimmed) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await removeAdvisor(emailTrimmed, token!, force);
      setSuccess(true);
      setStudentCount(0);
      setIsConfirming(false);
      setEmail("");
    } catch (e: unknown) {
      if (e instanceof ApiError && e.code === "ADVISOR_HAS_STUDENTS") {
        setStudentCount((e.details as { studentCount: number }).studentCount);
        return;
      }
      setError(e instanceof Error ? e.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestRemove = (event: React.FormEvent) => {
    event.preventDefault();
    if (email.trim()) {
      setIsConfirming(true);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={requestRemove} className="flex flex-col gap-5">
        <div aria-live="assertive" aria-atomic="true" className="empty:hidden">
          {error && <Alert>{error}</Alert>}
          {success && (
            <Alert variant="success">Advisor removed successfully.</Alert>
          )}
        </div>

        <TextField
          id="advisor-remove-email"
          label="Advisor GUC email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setStudentCount(0);
          }}
          placeholder="advisor@guc.edu.eg"
          required
        />

        <Button
          type="submit"
          variant="destructive"
          disabled={isSubmitting || !email.trim()}
        >
          {isSubmitting && <Spinner />}
          {isSubmitting ? "Removing..." : "Remove advisor"}
        </Button>
      </form>

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={(open) => {
          setIsConfirming(open);
          if (!open) setStudentCount(0);
        }}
        title="Remove advisor?"
        description={
          studentCount > 0
            ? `This advisor still has ${studentCount} assigned student${studentCount === 1 ? "" : "s"}. If you continue, they will be marked as not assigned until you give them a new advisor.`
            : "Removing an advisor does not delete their previous actions from the schedule activity history."
        }
        confirmLabel={
          studentCount > 0 ? "Remove and unassign students" : "Remove advisor"
        }
        isBusy={isSubmitting}
        error={error}
        onConfirm={handleRemove}
      />
    </div>
  );
}

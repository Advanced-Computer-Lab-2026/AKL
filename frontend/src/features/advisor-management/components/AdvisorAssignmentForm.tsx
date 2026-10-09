import * as React from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { assignAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";

interface AdvisorAssignmentProps {
  studentId: string;
  currentAdvisorEmail?: string;
  onSuccess?: () => void;
}

export function AdvisorAssignmentForm({
  studentId,
  currentAdvisorEmail,
  onSuccess
}: AdvisorAssignmentProps) {
  const { token } = useAuth();
  const [advisorEmail, setAdvisorEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const emailTrimmed = advisorEmail.trim();
    if (!emailTrimmed) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await assignAdvisor(studentId, emailTrimmed, token!);
      setSuccess(true);
      if (onSuccess) onSuccess();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div aria-live="assertive" aria-atomic="true">
        {error && <Alert>{error}</Alert>}
        {success && <Alert variant="info">Advisor assigned successfully.</Alert>}
      </div>

      {currentAdvisorEmail && (
        <p className="text-sm">
          Current advisor: <span className="font-semibold">{currentAdvisorEmail}</span>
        </p>
      )}

      <TextField
        id="assign-advisor-email"
        label="New Advisor GUC email"
        type="email"
        value={advisorEmail}
        onChange={(e) => setAdvisorEmail(e.target.value)}
        placeholder="advisor@guc.edu.eg"
        required
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {isSubmitting ? "Assigning..." : "Assign advisor"}
      </Button>
    </form>
  );
}

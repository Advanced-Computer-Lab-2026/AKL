import * as React from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { removeAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";

export function AdvisorRemoveForm() {
  const { token } = useAuth();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);

  const handleRemove = async () => {
    const emailTrimmed = email.trim();
    if (!emailTrimmed) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await removeAdvisor(emailTrimmed, token!);
      setSuccess(true);
      setIsConfirming(false);
      setEmail("");
    } catch (e: unknown) {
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
        <div aria-live="assertive" aria-atomic="true">
          {error && <Alert>{error}</Alert>}
          {success && <Alert variant="success">Advisor removed successfully.</Alert>}
        </div>

        <TextField
          id="advisor-remove-email"
          label="Advisor GUC email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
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
        onOpenChange={setIsConfirming}
        title="Remove advisor?"
        description="Removing an advisor does not delete their previous actions from the schedule activity history."
        confirmLabel="Remove advisor"
        isBusy={isSubmitting}
        error={error}
        onConfirm={handleRemove}
      />
    </div>
  );
}

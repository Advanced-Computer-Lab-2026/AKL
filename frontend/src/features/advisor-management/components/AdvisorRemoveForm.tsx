import * as React from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Dialog } from "@/components/Dialog";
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
          {success && <Alert variant="info">Advisor removed successfully.</Alert>}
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

      <Dialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Remove advisor"
        subtitle="Are you sure you want to remove this advisor from the system?"
        overline="Warning"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Removing an advisor does not delete their previous actions from the schedule activity history.
          </p>
          <div className="flex justify-end gap-3 mt-2">
            <Button variant="outline" onClick={() => setIsConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRemove}
              disabled={isSubmitting}
            >
              {isSubmitting && <Spinner />}
              Confirm removal
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

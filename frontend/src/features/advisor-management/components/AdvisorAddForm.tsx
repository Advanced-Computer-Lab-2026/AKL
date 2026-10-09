import * as React from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { addAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";

export function AdvisorAddForm() {
  const { token } = useAuth();
  const [email, setEmail] = React.useState("");
  const [result, setResult] = React.useState<{ fullName: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const emailTrimmed = email.trim();
    if (!emailTrimmed) return;

    setIsSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const data = await addAdvisor(emailTrimmed, token!);
      setResult(data);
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
      </div>

      <TextField
        id="advisor-add-email"
        label="Advisor GUC email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="advisor@guc.edu.eg"
        required
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {isSubmitting ? "Adding..." : "Add advisor"}
      </Button>

      {result && (
        <Alert variant="info">
          Successfully added {result.fullName} as an advisor.
        </Alert>
      )}
    </form>
  );
}

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/TextField";
import { Spinner } from "@/components/Spinner";
import { addAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";

export function AdvisorAddForm() {
  const { token } = useAuth();
  const [email, setEmail] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const emailTrimmed = email.trim();
    if (!emailTrimmed) return;

    setIsSubmitting(true);

    try {
      const data = await addAdvisor(emailTrimmed, token!);
      toast.success(`Successfully added ${data.fullName} as an advisor.`);
      setEmail("");
    } catch (e: unknown) {
      toast.error(
        e instanceof Error ? e.message : "An unexpected error occurred",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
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
    </form>
  );
}
import * as React from "react";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { assignAdvisor, getAdvisorOptions } from "../api";
import type { AdvisorOption } from "../api";
import { useAuth } from "@/hooks/useAuth";

interface AdvisorAssignmentProps {
  studentId: string;
  currentAdvisorEmail?: string;
  onSuccess?: (advisor: { fullName: string; email: string }) => void;
}

export function AdvisorAssignmentForm({
  studentId,
  currentAdvisorEmail,
  onSuccess,
}: AdvisorAssignmentProps) {
  const { token } = useAuth();
  const [options, setOptions] = React.useState<AdvisorOption[]>([]);
  const [optionsStatus, setOptionsStatus] = React.useState<
    "loading" | "ready" | "error"
  >("loading");
  const [advisorId, setAdvisorId] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getAdvisorOptions(token!);
        if (!active) return;
        setOptions(data);
        setOptionsStatus("ready");
      } catch (e: unknown) {
        if (!active) return;
        setError(
          e instanceof Error ? e.message : "Could not load the advisor list",
        );
        setOptionsStatus("error");
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const activeAdvisors = options.filter((option) => !option.isRemoved);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const selected = activeAdvisors.find((option) => option.id === advisorId);
    if (!selected) return;

    if (!selected.email) {
      setError(
        "This advisor's email isn't available, so the assignment can't be sent.",
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await assignAdvisor(studentId, selected.email, token!);
      setSuccess(true);
      setAdvisorId("");
      if (onSuccess) {
        onSuccess({ fullName: selected.fullName, email: selected.email });
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div aria-live="assertive" aria-atomic="true" className="empty:-mb-2">
        {error && <Alert>{error}</Alert>}
        {success && <Alert variant="success">Advisor assigned successfully.</Alert>}
      </div>

      {currentAdvisorEmail && (
        <p className="text-sm">
          Current advisor:{" "}
          <span className="font-semibold">{currentAdvisorEmail}</span>
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="assign-advisor-select" className="text-sm font-semibold">
          New advisor
        </label>
        <Select
          id="assign-advisor-select"
          value={advisorId}
          onChange={(event) => setAdvisorId(event.target.value)}
          disabled={optionsStatus !== "ready" || isSubmitting}
          required
          className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="" disabled>
            {optionsStatus === "loading"
              ? "Loading advisors..."
              : "Select an advisor"}
          </option>
          {activeAdvisors.map((option) => (
            <option key={option.id} value={option.id}>
              {option.fullName}
            </option>
          ))}
        </Select>
      </div>

      <Button type="submit" disabled={isSubmitting || !advisorId}>
        {isSubmitting && <Spinner />}
        {isSubmitting ? "Assigning..." : "Assign advisor"}
      </Button>
    </form>
  );
}
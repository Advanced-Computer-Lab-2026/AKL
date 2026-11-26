import { Button } from "@/components/ui/button";
import { fetchAcademicHistory } from "@/features/academic-history";
import { useApiResource } from "@/hooks/useApiResource";

const loadHistory = (token: string) =>
  fetchAcademicHistory({ kind: "self" }, token);

/** Advising students only: the server gives no history to normal students. */
export function CreditsValue() {
  const { state, reload } = useApiResource(loadHistory);

  if (state.status === "loading") return "Loading…";
  if (state.status === "ready") return state.data.student.completedCreditHours;
  return (
    <Button variant="link" className="h-auto p-0" onClick={reload}>
      Couldn&apos;t load. Try again
    </Button>
  );
}

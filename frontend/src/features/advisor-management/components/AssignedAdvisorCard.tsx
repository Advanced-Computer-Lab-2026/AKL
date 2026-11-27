import { UserX } from "lucide-react";
import * as React from "react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { getMyAdvisor } from "../api";
import { useAuth } from "@/hooks/useAuth";

export function AssignedAdvisorCard() {
  const { token } = useAuth();
  const [state, setState] = React.useState<{
    status: "loading" | "ready" | "error";
    advisor: { fullName: string; email: string } | null;
    message: string | null;
  }>({
    status: "loading",
    advisor: null,
    message: null,
  });

  React.useEffect(() => {
    async function fetchAdvisor() {
      try {
        const data = await getMyAdvisor(token!);
        setState({ status: "ready", advisor: data.advisor, message: null });
      } catch (e: unknown) {
        setState({
          status: "error",
          advisor: null,
          message: e instanceof Error ? e.message : "Failed to load advisor",
        });
      }
    }
    fetchAdvisor();
  }, [token]);

  if (state.status === "loading") {
    return <IconLoader label="Loading your assigned advisor" />;
  }

  if (state.status === "error") {
    return <Alert>{state.message}</Alert>;
  }

  if (!state.advisor) {
    return (
      <ListEmptyState
        size="page"
        icon={UserX}
        message="No advisor has been assigned to you yet."
        className="m-0 rounded-2xl border border-border bg-card"
      />
    );
  }

  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <p className="text-sm font-semibold text-muted-foreground">
        Assigned Advisor
      </p>
      <p className="text-xl font-heading font-semibold">
        {state.advisor.fullName}
      </p>
      <p className="text-sm opacity-75">{state.advisor.email}</p>
    </div>
  );
}

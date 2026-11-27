import { ListEmptyState } from "@/components/ListEmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SwapRequestsPanel } from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

export function SwitchGroupsPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Switch tutorials"
        description="Find an anonymous match and exchange tutorial sessions. Your subjects, group, lectures and labs stay the same."
      />
      {user?.studentProfile?.studentType === "NORMAL" ? (
        <SwapRequestsPanel />
      ) : (
        <ListEmptyState
          size="page"
          message="Tutorial swapping is for normal students. Advising students arrange schedule changes with their advisor."
        />
      )}
    </div>
  );
}

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { MyPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";

export function MyPreferencesPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-6">
        <PageHeader title="Scheduling preferences" />
        <ListPanel
          title="Scheduling preferences"
          isTitleVisible={false}
          className="flex-1"
        >
          <ListEmptyState
            size="page"
            message="Scheduling preferences are available to advising students."
          />
        </ListPanel>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MyPreferencesView />
    </div>
  );
}

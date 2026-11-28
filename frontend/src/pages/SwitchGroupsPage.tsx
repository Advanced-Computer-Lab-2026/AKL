import { CalendarOff, Users } from "lucide-react";
import { useSearchParams } from "react-router";
import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { ListEmptyState } from "@/components/ListEmptyState";
import { PageHeader } from "@/components/PageHeader";
import {
  SwapRequestsPanel,
  SwapCarousel,
  useSwapOptions,
} from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

function TutorialPreviews() {
  const { state, retry } = useSwapOptions();
  const [params, setParams] = useSearchParams();

  if (state.status === "loading") {
    return <IconLoader label="Loading the tutorials you can switch to" />;
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{state.message}</Alert>
        <Button variant="outline" size="lg" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  }

  if (state.status === "no-schedule") {
    return (
      <ListEmptyState
        size="compact"
        icon={CalendarOff}
        title="You don't have a schedule yet"
        message="Tutorials to switch to appear once a schedule is assigned to you."
        className="m-0"
      />
    );
  }

  if (state.status === "no-term") {
    return (
      <ListEmptyState
        size="compact"
        icon={CalendarOff}
        title="No term is in progress"
        message="Tutorials to switch to appear once the current term starts."
        className="m-0"
      />
    );
  }

  const { options } = state.data;
  // The open card lives in the URL, so refresh and Back keep it.
  const requested = options.findIndex(
    (option) => option.templateId === params.get("option"),
  );
  const index = requested >= 0 ? requested : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {options.length === 0 ? (
        <ListEmptyState
          size="compact"
          icon={Users}
          title="No tutorial previews match your courses"
          message="No published tutorial preview matches your registered courses right now."
          className="m-0"
        />
      ) : (
        <SwapCarousel
          options={options}
          index={index}
          onIndexChange={(next) =>
            setParams({ option: options[next].templateId }, { replace: true })
          }
        />
      )}
    </div>
  );
}

export function SwitchGroupsPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Switch Tutorials"
        description="Find an anonymous match and exchange tutorial sessions. Your subjects, group, lectures and labs stay the same."
      />
      {user?.studentProfile?.studentType === "NORMAL" ? (
        <SwapRequestsPanel browse={<TutorialPreviews />} />
      ) : (
        <ListEmptyState
          size="page"
          message="Tutorial swapping is for normal students. Advising students arrange schedule changes with their advisor."
        />
      )}
    </div>
  );
}

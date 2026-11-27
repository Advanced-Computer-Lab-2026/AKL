import { CalendarOff, Users } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  SwapCarousel,
  useSwapOptions,
  SwapRequestsPanel,
} from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

function SwitchGroups() {
  const { state, retry } = useSwapOptions();
  const [params, setParams] = useSearchParams();

  if (state.status === "loading") {
    return <IconLoader label="Loading the groups you can switch to" />;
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
        message="Groups to switch to appear once a schedule is assigned to you."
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
        message="Groups to switch to appear once the current term starts."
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
    <div className="flex min-h-0 flex-col gap-4">
      {options.length === 0 ? (
        <ListEmptyState
          size="compact"
          icon={Users}
          title="No groups match your courses"
          message="No other published schedule has exactly your courses, so there's no group to switch to right now."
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

/**
 * Req 34: a normal student's whole-schedule swap options. Every schedule here
 * has exactly the student's courses; each shows its complete week.
 */
export function SwitchGroupsPage() {
  const [revision, setRevision] = useState(0);
  const { user } = useAuth();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Switch groups"
        description="Exchange your complete timetable with another student, or send a request for the groups you want."
      />
      {user?.studentProfile?.studentType === "NORMAL" ? (
        <SwapRequestsPanel
          onChanged={() => setRevision((n) => n + 1)}
          browse={<SwitchGroups key={revision} />}
        />
      ) : (
        <ListPanel
          title="Switch groups"
          isTitleVisible={false}
          className="flex-1"
        >
          <ListEmptyState
            size="page"
            message="Switching groups is for normal students. Advising students' schedules are built with their advisor."
          />
        </ListPanel>
      )}
    </div>
  );
}

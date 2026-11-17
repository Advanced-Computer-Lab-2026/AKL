import { useState } from "react";
import { SwapRequestsPanel } from "@/features/schedule/components/SwapRequestsPanel";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { DiamondMark } from "@/components/DiamondMark";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  scheduleGroupLabel,
  SwapCarousel,
  useSwapOptions,
} from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

function formatTerm(term: { academicYear: string; season: string }) {
  return `${term.season.charAt(0)}${term.season.slice(1).toLowerCase()} ${term.academicYear}`;
}

/** Nothing to show, with the brand's diamond: what happened and what it means. */
function EmptyState({ title, children }: { title: string; children: string }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-6 text-card-foreground">
      <DiamondMark />
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      <p className="text-muted-foreground">{children}</p>
    </div>
  );
}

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
      <EmptyState title="You don't have a schedule yet">
        Groups to switch to appear once a schedule is assigned to you.
      </EmptyState>
    );
  }

  if (state.status === "no-term") {
    return (
      <EmptyState title="No term is in progress">
        Groups to switch to appear once the current term starts.
      </EmptyState>
    );
  }

  const { term, current, options } = state.data;
  const currentLabel = scheduleGroupLabel(current);
  // The open card lives in the URL, so refresh and Back keep it.
  const requested = options.findIndex(
    (option) => option.templateId === params.get("option"),
  );
  const index = requested >= 0 ? requested : 0;

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <p className="text-muted-foreground">
        {currentLabel ? (
          <>
            You're in{" "}
            <span className="font-semibold text-foreground">
              {currentLabel}
            </span>
          </>
        ) : (
          "Your current group isn't recorded"
        )}{" "}
        for {formatTerm(term)}.
      </p>

      {options.length === 0 ? (
        <EmptyState title="No groups match your courses">
          No other published schedule has exactly your courses, so there's no
          group to switch to right now.
        </EmptyState>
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
    <div className="flex min-h-0 flex-col gap-6">
      <PageHeader
        title="Switch groups"
        description="Groups and tutorials whose schedule has exactly your courses. Browse each complete week."
      />
      {user?.studentProfile?.studentType === "NORMAL" ? (
        <>
          <SwapRequestsPanel onChanged={() => setRevision((n) => n + 1)} />
          <SwitchGroups key={revision} />
        </>
      ) : (
        <Alert variant="info">
          Switching groups is for normal students. Advising students' schedules
          are built with their advisor.
        </Alert>
      )}
    </div>
  );
}

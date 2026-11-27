import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import type {
  SwapRequestContext,
  WholeScheduleSwapRequest,
} from "../swapRequestTypes";
import { WeekGrid } from "./WeekGrid";
import { WithdrawScheduleRequestButton } from "./WithdrawScheduleRequestButton";

interface SwapRequestFormProps {
  context?: SwapRequestContext | null;
  active?: WholeScheduleSwapRequest;
  selected: number[];
  busy: boolean;
  browse?: ReactNode;
  onSelect: (group: number, checked: boolean) => void;
  onSubmit: () => void;
  onWithdrawn: () => void;
}

export function SwapRequestForm({
  context,
  active,
  selected,
  busy,
  browse,
  onSelect,
  onSubmit,
  onWithdrawn,
}: SwapRequestFormProps) {
  const preview = browse && (
    <details className="mb-5 rounded-lg border border-border p-4">
      <summary className="cursor-pointer font-semibold">
        Preview group timetables
      </summary>
      <div className="mt-4">{browse}</div>
    </details>
  );
  if (active)
    return (
      <SectionCard
        title="Your request is open"
        className="flex flex-1 flex-col"
        aside={<StatusPill tone="active">Waiting for a match</StatusPill>}
      >
        <p>
          You want to move from{" "}
          <strong>group {active.current.groupNumber}</strong> to{" "}
          <strong>
            {active.desiredGroups.map((group) => `group ${group}`).join(" or ")}
          </strong>
          .
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Another eligible student can accept your request. Your timetable stays
          the same until the swap is completed.
        </p>
        <details className="my-5">
          <summary className="cursor-pointer text-sm font-semibold">
            View the schedule in this request
          </summary>
          <div className="mt-4">
            <WeekGrid schedule={active.current} />
          </div>
        </details>
        {preview}
        <div className="flex flex-wrap items-center gap-3">
          <WithdrawScheduleRequestButton
            kind="swap"
            requestId={active.id}
            disabled={busy}
            onWithdrawn={onWithdrawn}
          />
          <span className="text-sm text-muted-foreground">
            Withdraw it if you want to choose different groups.
          </span>
        </div>
      </SectionCard>
    );
  if (!context)
    return (
      <SectionCard title="Your swap request" className="flex flex-1 flex-col">
        <p className="text-sm text-muted-foreground">
          Your current schedule could not be loaded. Refresh requests to try
          again.
        </p>
      </SectionCard>
    );
  return (
    <SectionCard
      title="Ask to move to another group"
      className="flex flex-1 flex-col"
    >
      <p className="mb-5 text-sm text-muted-foreground">
        Choose the groups you would accept. Your request stays open until
        another eligible student agrees to exchange complete schedules with you.
      </p>
      {preview}
      {!context.canSubmit ? (
        <p>The swap deadline has passed. You can still view your history.</p>
      ) : (
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <fieldset disabled={busy}>
            <legend className="mb-3 font-semibold">
              Which groups would you accept?
            </legend>
            <div className="flex flex-wrap gap-3">
              {context.eligibleGroups.map((group) => (
                <label
                  key={group}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border px-5 py-3 ${selected.includes(group) ? "border-primary bg-muted" : "border-border"}`}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(group)}
                    onChange={(event) => onSelect(group, event.target.checked)}
                  />
                  Group {group}
                </label>
              ))}
            </div>
            {!context.eligibleGroups.length && (
              <ListEmptyState
                size="compact"
                icon={Users}
                message="No other eligible groups are available for your courses."
                className="m-0"
              />
            )}
          </fieldset>
          <p className="text-sm text-muted-foreground">
            {selected.length
              ? `Your request will offer your group ${context.current.groupNumber} schedule in exchange for ${selected.map((group) => `group ${group}`).join(" or ")}.`
              : "You can choose more than one group."}
          </p>
          <Button
            className="self-start"
            type="submit"
            disabled={busy || !selected.length}
          >
            {busy ? "Sending request…" : "Send swap request"}
          </Button>
        </form>
      )}
    </SectionCard>
  );
}

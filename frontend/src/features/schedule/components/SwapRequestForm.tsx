import { Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import type {
  SwapRequestContext,
  TutorialSwapRequest,
  TutorialTarget,
} from "../swapRequestTypes";
import { WeekGrid } from "./WeekGrid";
import { formatSwapTargets, tutorialTargetKey } from "../swapRequestTypes";
import { WithdrawScheduleRequestButton } from "./WithdrawScheduleRequestButton";

interface SwapRequestFormProps {
  context?: SwapRequestContext | null;
  active?: TutorialSwapRequest;
  selected: TutorialTarget[];
  busy: boolean;
  browse?: ReactNode;
  onSelect: (target: TutorialTarget, checked: boolean) => void;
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
  const [expandedGroups, setExpandedGroups] = useState<number[]>([]);
  const preview = browse && (
    <details className="mb-5 rounded-lg border border-border p-4">
      <summary className="cursor-pointer font-semibold">
        Preview tutorial timetables
      </summary>
      <div className="mt-4">{browse}</div>
    </details>
  );
  if (active)
    return (
      <SectionCard
        title="Your request is open"
        aside={<StatusPill tone="active">Waiting for a match</StatusPill>}
      >
        <p>
          You want to move from{" "}
          <strong>
            Group {active.current.groupNumber} / Tutorial{" "}
            {active.current.tutorialNumber}
          </strong>{" "}
          to <strong>{formatSwapTargets(active)}</strong>.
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
            Delete it if you want to choose different tutorials.
          </span>
        </div>
      </SectionCard>
    );
  if (!context)
    return (
      <SectionCard title="Your swap request">
        <p className="text-sm text-muted-foreground">
          Your current schedule could not be loaded. Refresh requests to try
          again.
        </p>
      </SectionCard>
    );
  return (
    <SectionCard title="Ask to move to another tutorial">
      <p className="mb-5 text-sm text-muted-foreground">
        Choose any published tutorial except your current group and tutorial
        combination. The same tutorial number in another group is allowed. A
        swap completes only with matching courses and compatible tutorial times.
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
              Which tutorials would you accept?
            </legend>
            <div className="space-y-3">
              {(
                context.eligibleTutorialGroups ?? [
                  {
                    groupNumber: context.current.groupNumber ?? 0,
                    tutorials: context.eligibleTutorials,
                  },
                ]
              )
                .map((group) => ({
                  ...group,
                  tutorials: group.tutorials.filter(
                    (number) =>
                      number !== context.current.tutorialNumber ||
                      group.groupNumber !== context.current.groupNumber,
                  ),
                }))
                .filter((group) => group.tutorials.length > 0)
                .map((group) => {
                  const expanded = expandedGroups.includes(group.groupNumber);
                  return (
                    <div
                      key={group.groupNumber}
                      className="rounded-xl border border-border"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto w-full justify-between rounded-xl px-4 py-3 text-left"
                        aria-expanded={expanded}
                        aria-controls={`tutorial-group-${group.groupNumber}`}
                        onClick={() =>
                          setExpandedGroups((old) =>
                            expanded
                              ? old.filter(
                                  (number) => number !== group.groupNumber,
                                )
                              : [...old, group.groupNumber],
                          )
                        }
                      >
                        <span>Group {group.groupNumber}</span>
                        <span aria-hidden="true">{expanded ? "?" : "+"}</span>
                      </Button>
                      {expanded && (
                        <div
                          id={`tutorial-group-${group.groupNumber}`}
                          className="flex flex-wrap gap-3 border-t border-border p-4"
                        >
                          {group.tutorials.map((number) => (
                            <label
                              key={tutorialTargetKey({
                                groupNumber: group.groupNumber,
                                tutorialNumber: number,
                              })}
                              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 ${selected.some((target) => target.groupNumber === group.groupNumber && target.tutorialNumber === number) ? "border-primary bg-muted" : "border-border"}`}
                            >
                              <input
                                type="checkbox"
                                checked={selected.some(
                                  (target) =>
                                    target.groupNumber === group.groupNumber &&
                                    target.tutorialNumber === number,
                                )}
                                onChange={(event) =>
                                  onSelect(
                                    {
                                      groupNumber: group.groupNumber,
                                      tutorialNumber: number,
                                    },
                                    event.target.checked,
                                  )
                                }
                              />
                              Tutorial {number}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
            {!context.eligibleTutorials.length && (
              <ListEmptyState
                icon={Users}
                message="No other eligible tutorials are available for your courses."
                className="m-0"
              />
            )}
          </fieldset>
          <p className="text-sm text-muted-foreground">
            {selected.length
              ? `Your request offers Group ${context.current.groupNumber} / Tutorial ${context.current.tutorialNumber} for ${selected.map((target) => `Group ${target.groupNumber} / Tutorial ${target.tutorialNumber}`).join(" or ")}.`
              : "You can choose more than one tutorial."}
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

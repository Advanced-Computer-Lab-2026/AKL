import { ArrowLeftRight, CalendarSearch, History } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import {
  publishScheduleUpdate,
  useScheduleUpdates,
} from "@/lib/scheduleUpdates";
import type {
  SwapRequestContext,
  SwapSnapshot,
  TutorialSwapRequest,
  TutorialTarget,
} from "../swapRequestTypes";
import { SwapRequestForm } from "./SwapRequestForm";
import {
  formatSwapGroup,
  groupSwapTargets,
  tutorialTargetKey,
} from "../swapRequestTypes";
import {
  SwapComparisonDialog,
  SwapHistoryDialog,
} from "./SwapComparisonDialog";
import { formatDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

const path = "/schedules/me/swap-requests";
async function load(token: string) {
  const [history, open, context] = await Promise.all([
    apiRequest<TutorialSwapRequest[]>(path, { token }),
    apiRequest<TutorialSwapRequest[]>(`${path}/open`, { token }),
    apiRequest<SwapRequestContext>(`${path}/context`, { token }).then(
      (data) => ({ data, error: "" }),
      (error) => ({
        data: null,
        error:
          error instanceof Error
            ? error.message
            : "Could not load your current schedule.",
      }),
    ),
  ]);
  return { history, open, context };
}
const label = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase();
type View = "available" | "request" | "history";

export function SwapRequestsPanel({
  onChanged,
  browse,
}: {
  onChanged?: () => void;
  browse?: ReactNode;
}) {
  const { token } = useAuth();
  const { state, reload, refresh, update } = useApiResource(load);
  useScheduleUpdates(refresh);
  const [selected, setSelected] = useState<TutorialTarget[]>([]);
  const [chosenView, setChosenView] = useState<View | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<TutorialSwapRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const inFlight = useRef(false);

  async function act(suffix: string, body?: unknown) {
    if (!token || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const result = await apiRequest<{ current?: SwapSnapshot }>(
        `${path}${suffix}`,
        { token, method: "POST", body },
      );
      const ignored = suffix.endsWith("/ignore");
      const completed = suffix.endsWith("/complete");
      // Remove obsolete cards before the background recalculation returns.
      if (ignored || completed)
        update((data) => ({
          ...data,
          open: completed
            ? []
            : data.open.filter(
                (request) => !suffix.startsWith(`/${request.id}/`),
              ),
          context:
            completed && result.current && data.context.data
              ? {
                  data: { ...data.context.data, current: result.current },
                  error: "",
                }
              : data.context,
        }));
      setSelected([]);
      setReviewing(null);
      setChosenView(ignored || completed ? "available" : "request");
      toast.success(
        ignored
          ? "Request ignored. It stays available to other students."
          : completed
            ? "Tutorials exchanged. Your schedule and available swaps are up to date."
            : "Swap request sent. Your tutorial stays the same until a swap is confirmed.",
      );
      publishScheduleUpdate();
      refresh();
      onChanged?.();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save the swap request.",
      );
      setReviewing(null);
      refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  if (state.status === "loading")
    return <IconLoader label="Loading tutorial swaps" />;
  if (state.status === "error")
    return (
      <SectionCard title="Swaps could not be loaded">
        <Alert>{state.message}</Alert>
        <Button className="mt-4 self-start" variant="outline" onClick={reload}>
          Try again
        </Button>
      </SectionCard>
    );
  const { history, open: loadedOpen, context } = state.data;
  const active = history.find((request) => request.status === "OPEN");
  const past = history.filter((request) => request.status !== "OPEN");
  const c = context.data;
  const open = loadedOpen.filter((request) =>
    request.desiredTutorialAssignments?.some(
      (target) =>
        target.groupNumber === c?.current.groupNumber &&
        target.tutorialNumber === c?.current.tutorialNumber,
    ),
  );
  const view = chosenView ?? (active ? "request" : "available");
  const tabs: { id: View; title: string; count?: number }[] = [
    { id: "available", title: "Available Swaps", count: open.length },
    { id: "request", title: "My request" },
    { id: "history", title: "History", count: past.length },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      {c && (
        <SectionCard className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              Your confirmed assignment
            </p>
            <p className="font-heading text-2xl font-semibold">
              Tutorial {c.current.tutorialNumber}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Group {c.current.groupNumber} · Your group and subjects stay the
              same.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Swap deadline: {formatDate(c.swapDeadline)}
          </p>
        </SectionCard>
      )}
      {context.error && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{context.error}</Alert>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border">
        <nav aria-label="Swap views" className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              type="button"
              key={tab.id}
              aria-current={view === tab.id ? "page" : undefined}
              onClick={() => setChosenView(tab.id)}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold focus-visible:outline-ring ${view === tab.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {tab.title}
              {tab.count !== undefined && ` (${tab.count})`}
              {tab.id === "request" && active && " · Open"}
            </button>
          ))}
        </nav>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <RefreshButton label="Refresh requests" onClick={reload} />
          {/* Req 34: browsing the eligible groups' timetables has nothing to do with any one request. */}
          {browse && (
            <>
              <Button size="sm" onClick={() => setIsPreviewOpen(true)}>
                <CalendarSearch aria-hidden="true" />
                Preview tutorial timetables
              </Button>
              <Dialog
                open={isPreviewOpen}
                onOpenChange={setIsPreviewOpen}
                title="Tutorial Timetables"
                subtitle="Preview tutorial sessions while keeping your registered subjects, lectures and labs."
                wide
                compact
                fitViewport
              >
                {isPreviewOpen && browse}
              </Dialog>
            </>
          )}
        </div>
      </div>
      {view === "request" && (
        <SwapRequestForm
          context={c}
          active={active}
          selected={selected}
          busy={busy}
          onSelect={(tutorial, checked) =>
            setSelected((old) =>
              checked
                ? [...old, tutorial]
                : old.filter(
                    (value) =>
                      tutorialTargetKey(value) !== tutorialTargetKey(tutorial),
                  ),
            )
          }
          onSubmit={() =>
            void act("", { desiredTutorialAssignments: selected })
          }
          onWithdrawn={() => {
            publishScheduleUpdate();
            refresh();
            onChanged?.();
          }}
        />
      )}
      {view === "available" && (
        <SectionCard
          title="Find your next tutorial"
          className={cn(!open.length && "flex flex-1 flex-col")}
        >
          <p className="mb-5 text-sm text-muted-foreground">
            These anonymous students are requesting your current tutorial
            {c
              ? ` (${c.current.tutorialNumber}) in Group ${c.current.groupNumber}`
              : ""}{" "}
            and have matching registered courses. Compare both schedules before
            exchanging tutorial sessions. Lectures and labs stay yours.
          </p>
          {!open.length && (
            <ListEmptyState
              size="compact"
              icon={ArrowLeftRight}
              title="No matching tutorial swaps right now"
              message="Create a request for the tutorials you would accept. New matches appear here automatically."
              className="m-0 my-auto"
            >
              <Button
                variant="secondary"
                onClick={() => setChosenView("request")}
              >
                Choose tutorials
              </Button>
            </ListEmptyState>
          )}
          {open.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[44rem] border-collapse text-left text-base">
                <caption className="sr-only">
                  Available tutorial swap requests
                </caption>
                <thead className="bg-muted/40 text-sm text-muted-foreground">
                  <tr>
                    {[
                      "Request",
                      "Group number",
                      "Tutorial number",
                      "Desired group options",
                      "Action",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-5 py-3 font-semibold"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {open.map((request, index) => (
                    <tr
                      key={request.id}
                      className="border-t border-border transition-colors hover:bg-muted/30"
                    >
                      <th scope="row" className="px-5 py-4 font-semibold">
                        Request {index + 1}
                      </th>
                      <td className="px-5 py-4 tabular-nums">
                        {request.current.groupNumber}
                      </td>
                      <td className="px-5 py-4 tabular-nums">
                        {request.current.tutorialNumber}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(request.desiredTutorialAssignments ?? []).map(
                            (target) => {
                              // The option that is the viewer's own group and tutorial is what makes the swap possible.
                              const isMine =
                                target.groupNumber === c?.current.groupNumber &&
                                target.tutorialNumber ===
                                  c?.current.tutorialNumber;
                              return (
                                <StatusPill
                                  key={tutorialTargetKey(target)}
                                  tone={isMine ? "on" : "default"}
                                  className="tabular-nums"
                                >
                                  Group {target.groupNumber} / Tutorial{" "}
                                  {target.tutorialNumber}
                                  {isMine && " (yours)"}
                                </StatusPill>
                              );
                            },
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Button
                          disabled={busy}
                          onClick={() => setReviewing(request.id)}
                        >
                          Compare
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}
      {view === "history" && (
        <SectionCard
          title="My swap history"
          className={cn(!past.length && "flex flex-1 flex-col")}
        >
          {!past.length && (
            <ListEmptyState
              size="compact"
              icon={History}
              message="No past requests yet. Completed and withdrawn requests will be kept here."
              className="m-0 my-auto"
            />
          )}
          <div className="space-y-4">
            {past.map((request) => (
              <article
                key={request.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-2">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Offered</span>
                      <StatusPill className="tabular-nums">
                        Group {request.current.groupNumber ?? "—"} / Tutorial{" "}
                        {request.current.tutorialNumber ??
                          request.current.tutorial ??
                          "—"}
                      </StatusPill>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Wanted</span>
                      {groupSwapTargets(request).length > 0 ? (
                        groupSwapTargets(request).map((group) => (
                          <StatusPill
                            key={group.groupNumber}
                            className="tabular-nums"
                          >
                            {formatSwapGroup(group)}
                          </StatusPill>
                        ))
                      ) : (
                        <span>Previous group request</span>
                      )}
                    </div>
                  </div>
                  <StatusPill
                    tone={request.status === "COMPLETED" ? "on" : "muted"}
                  >
                    {label(request.status)}
                  </StatusPill>
                </div>
                {request.invalidationReason && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {request.invalidationReason}
                  </p>
                )}
                <div className="mt-3 flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setViewing(request)}
                  >
                    View saved schedules
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>
      )}
      {viewing && (
        <SwapHistoryDialog request={viewing} onClose={() => setViewing(null)} />
      )}
      {reviewing && (
        <SwapComparisonDialog
          key={reviewing}
          requestId={reviewing}
          busy={busy}
          onClose={() => setReviewing(null)}
          onIgnore={() => void act(`/${reviewing}/ignore`)}
          onConfirm={(comparisonVersion) =>
            void act(`/${reviewing}/complete`, { comparisonVersion })
          }
        />
      )}
    </div>
  );
}

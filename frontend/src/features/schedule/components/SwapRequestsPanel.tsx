import { ArrowLeftRight, CalendarSearch, History } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import type {
  SwapRequestContext,
  WholeScheduleSwapRequest,
} from "../swapRequestTypes";
import { scheduleGroupLabel } from "../utils";
import { SwapRequestForm } from "./SwapRequestForm";
import { WeekGrid } from "./WeekGrid";
import { formatDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

const path = "/schedules/me/swap-requests";
async function load(token: string) {
  const [history, open, context] = await Promise.all([
    apiRequest<WholeScheduleSwapRequest[]>(path, { token }),
    apiRequest<WholeScheduleSwapRequest[]>(`${path}/open`, { token }),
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
const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();
type View = "available" | "request" | "history";

export function SwapRequestsPanel({
  onChanged,
  browse,
}: {
  onChanged?: () => void;
  browse?: ReactNode;
}) {
  const { token } = useAuth();
  const { state, reload } = useApiResource(load);
  const [selected, setSelected] = useState<number[]>([]);
  const [chosenView, setChosenView] = useState<View | null>(null);
  const [reviewing, setReviewing] = useState<WholeScheduleSwapRequest | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const inFlight = useRef(false);
  async function act(suffix: string, body?: unknown) {
    if (!token || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await apiRequest(`${path}${suffix}`, { token, method: "POST", body });
      setSelected([]);
      setReviewing(null);
      setChosenView(suffix ? "history" : "request");
      toast.success(
        suffix
          ? "Swap completed. Your updated timetable is in My Schedule."
          : "Swap request sent. You can track it under My request.",
      );
      reload();
      onChanged?.();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save the swap request.",
      );
      setReviewing(null);
      reload();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  if (state.status === "loading")
    return <IconLoader label="Loading swap requests" />;
  if (state.status === "error")
    return (
      <SectionCard title="Swaps could not be loaded">
        <Alert>{state.message}</Alert>
        <Button className="mt-4 self-start" onClick={reload}>
          Try again
        </Button>
      </SectionCard>
    );
  const { history, open, context } = state.data;
  const active = history.find((request) => request.status === "OPEN");
  const past = history.filter((request) => request.status !== "OPEN");
  const c = context.data;
  const view =
    chosenView ?? (active ? "request" : open.length ? "available" : "request");
  const tabs: { id: View; title: string; count?: number }[] = [
    { id: "available", title: "Available swaps", count: open.length },
    { id: "request", title: "My request" },
    { id: "history", title: "History", count: past.length },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      {c && (
        <SectionCard className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              Your current schedule
            </p>
            <p className="font-heading text-2xl font-semibold">
              {scheduleGroupLabel(c.current)}
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            <p>Your registered courses stay the same in a swap.</p>
            <p className="mt-1">Swap deadline: {formatDate(c.swapDeadline)}</p>
          </div>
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
                Preview group timetables
              </Button>
              <Dialog
                open={isPreviewOpen}
                onOpenChange={setIsPreviewOpen}
                title="Group timetables"
                subtitle="The groups you could swap into, with their complete weekly schedules."
                wide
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
          onSelect={(group, checked) =>
            setSelected((old) =>
              checked
                ? [...old, group]
                : old.filter((value) => value !== group),
            )
          }
          onSubmit={() => void act("", { desiredGroups: selected })}
          onWithdrawn={() => {
            reload();
            onChanged?.();
          }}
        />
      )}
      {view === "available" && (
        <SectionCard
          title="Accept a swap that matches your courses"
          className={cn(!open.length && "flex flex-1 flex-col")}
        >
          <p className="mb-5 text-sm text-muted-foreground">
            These students want your group. Review the timetable, then confirm
            to exchange your entire schedule immediately. You do not need to
            submit your own request first.
          </p>
          {!open.length && (
            <ListEmptyState
              size="compact"
              icon={ArrowLeftRight}
              title="No matching swaps right now"
              message="Send your own request and wait for another student to accept it."
              className="m-0 my-auto"
            >
              <Button onClick={() => setChosenView("request")}>
                Choose desired groups
              </Button>
            </ListEmptyState>
          )}
          <div className="flex flex-col gap-4">
            {open.map((request) => (
              <article
                key={request.id}
                className="rounded-xl border border-border p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">
                      Move to group {request.current.groupNumber}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      They want{" "}
                      {request.desiredGroups
                        .map((group) => `group ${group}`)
                        .join(" or ")}
                      . Your course list matches.
                    </p>
                  </div>
                  <Button disabled={busy} onClick={() => setReviewing(request)}>
                    Review swap
                  </Button>
                </div>
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold">
                    Preview group {request.current.groupNumber} timetable
                  </summary>
                  <div className="mt-4">
                    <WeekGrid schedule={request.current} />
                  </div>
                </details>
              </article>
            ))}
          </div>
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
              message="No completed, withdrawn, or expired requests yet. Your open request appears under My request."
              className="m-0 my-auto"
            />
          )}
          <div className="flex flex-col gap-4">
            {past.map((request) => (
              <article
                key={request.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold">
                    {label(request.status)} · Group{" "}
                    {request.current.groupNumber} · Desired:{" "}
                    {request.desiredGroups.join(", ")}
                  </h3>
                  <StatusPill
                    tone={request.status === "COMPLETED" ? "on" : "muted"}
                  >
                    {label(request.status)}
                  </StatusPill>
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold">
                    View group schedules
                  </summary>
                  <div className="mt-4">
                    <WeekGrid schedule={request.current} />
                    {request.counterpart && (
                      <>
                        <p className="mt-5 mb-3 font-semibold">
                          Exchanged with group {request.counterpart.groupNumber}
                        </p>
                        <WeekGrid schedule={request.counterpart} />
                      </>
                    )}
                  </div>
                </details>
              </article>
            ))}
          </div>
        </SectionCard>
      )}
      <ConfirmDialog
        open={reviewing !== null}
        onOpenChange={(next) => {
          if (!inFlight.current && !next) setReviewing(null);
        }}
        title={`Swap group ${c?.current.groupNumber ?? "—"} for group ${reviewing?.current.groupNumber ?? "—"}?`}
        description={
          <>
            You will receive the other student’s complete timetable, and they
            will receive yours. All lectures, tutorials, and labs move together.
            Your registered courses stay the same.
            <br />
            <br />
            This exchanges schedules immediately.
          </>
        }
        confirmVariant="default"
        confirmLabel="Confirm swap"
        cancelLabel="Keep my schedule"
        isBusy={busy}
        onConfirm={() => {
          if (reviewing) void act(`/${reviewing.id}/complete`);
        }}
      />
    </div>
  );
}

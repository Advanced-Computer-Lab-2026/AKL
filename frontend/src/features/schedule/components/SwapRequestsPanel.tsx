import { useState } from "react";
import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import type { ScheduleView } from "../types";
import { WeekGrid } from "./WeekGrid";

type Snapshot = Pick<
  ScheduleView,
  "groupNumber" | "courses" | "week" | "daysOff"
>;
interface SwapRequest {
  id: string;
  status: "OPEN" | "COMPLETED" | "WITHDRAWN" | "EXPIRED";
  current: Snapshot;
  counterpart?: Snapshot | null;
  desiredGroups: number[];
}
interface Context {
  swapDeadline: string;
  canSubmit: boolean;
  current: Snapshot;
  eligibleGroups: number[];
}
const path = "/schedules/me/swap-requests";
async function load(token: string) {
  const [history, open, context] = await Promise.all([
    apiRequest<SwapRequest[]>(path, { token }),
    apiRequest<SwapRequest[]>(`${path}/open`, { token }),
    apiRequest<Context>(`${path}/context`, { token }).then(
      (data) => ({ data, error: "" }),
      (error) => ({
        data: null,
        error:
          error instanceof Error
            ? error.message
            : "Could not load your schedule.",
      }),
    ),
  ]);
  return { history, open, context };
}
const label = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase();
export function SwapRequestsPanel({ onChanged }: { onChanged?: () => void }) {
  const { token } = useAuth();
  const { state, reload } = useApiResource(load);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(suffix: string, body?: unknown) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(`${path}${suffix}`, { token, method: "POST", body });
      setSelected([]);
      reload();
      onChanged?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the swap request.",
      );
      reload();
    } finally {
      setBusy(false);
    }
  }
  if (state.status === "loading")
    return <p role="status">Loading swap requests…</p>;
  if (state.status === "error")
    return (
      <Alert>
        {state.message}
        <Button onClick={reload}>Try again</Button>
      </Alert>
    );
  const { history, open, context } = state.data;
  const active = history.some((r) => r.status === "OPEN");
  const c = context.data;
  return (
    <div className="flex flex-col gap-5">
      {error && <Alert>{error}</Alert>}
      {context.error && <Alert>{context.error}</Alert>}
      {c && (
        <SectionCard title="Request a whole-schedule swap">
          <p>
            Your current group: <strong>{c.current.groupNumber}</strong>. This
            schedule is taken from your processed record.
          </p>
          <details className="my-3">
            <summary>View my complete current schedule</summary>
            <WeekGrid schedule={c.current} />
          </details>
          <p className="text-sm text-muted-foreground">
            Deadline: {new Date(c.swapDeadline).toLocaleString()}
          </p>
          {active ? (
            <p>
              You already have an open request. Withdraw it before submitting
              another.
            </p>
          ) : !c.canSubmit ? (
            <p>The swap deadline has passed.</p>
          ) : (
            <form
              className="mt-3 flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void act("", { desiredGroups: selected });
              }}
            >
              <fieldset disabled={busy}>
                <legend className="mb-2 font-semibold">
                  Desired groups (choose one or more)
                </legend>
                <div className="flex flex-wrap gap-4">
                  {c.eligibleGroups.map((g) => (
                    <label key={g} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.includes(g)}
                        onChange={(e) =>
                          setSelected((old) =>
                            e.target.checked
                              ? [...old, g]
                              : old.filter((n) => n !== g),
                          )
                        }
                      />
                      Group {g}
                    </label>
                  ))}
                </div>
              </fieldset>
              {!c.eligibleGroups.length && (
                <p>No eligible desired groups are available.</p>
              )}
              <Button
                className="self-start"
                disabled={busy || !selected.length}
                type="submit"
              >
                Submit swap request
              </Button>
            </form>
          )}
        </SectionCard>
      )}
      <SectionCard title="Open swaps you can complete">
        {!open.length && <p>No eligible open requests right now.</p>}
        {open.map((r) => (
          <article
            key={r.id}
            className="flex flex-col gap-3 border-b py-4 last:border-0"
          >
            <h3 className="font-semibold">Group {r.current.groupNumber}</h3>
            <p>Desired groups: {r.desiredGroups.join(", ")}</p>
            <WeekGrid schedule={r.current} />
            <Button
              className="self-start"
              disabled={busy}
              onClick={() => void act(`/${r.id}/complete`)}
            >
              Exchange my whole schedule with group {r.current.groupNumber}
            </Button>
          </article>
        ))}
      </SectionCard>
      <SectionCard title="My swap requests">
        {!history.length && (
          <p>You have no submitted or completed swap requests.</p>
        )}
        {history.map((r) => (
          <article
            key={r.id}
            className="flex flex-col gap-3 border-b py-4 last:border-0"
          >
            <h3 className="font-semibold">
              {label(r.status)} · Group {r.current.groupNumber} · Desired:{" "}
              {r.desiredGroups.join(", ")}
            </h3>
            <details>
              <summary>View group schedules</summary>
              <WeekGrid schedule={r.current} />
              {r.counterpart && (
                <>
                  <p className="mt-3 font-semibold">
                    Exchanged with group {r.counterpart.groupNumber}
                  </p>
                  <WeekGrid schedule={r.counterpart} />
                </>
              )}
            </details>
            {r.status === "OPEN" && (
              <Button
                variant="outline"
                className="self-start"
                disabled={busy}
                onClick={() => void act(`/${r.id}/withdraw`)}
              >
                Withdraw request
              </Button>
            )}
          </article>
        ))}
      </SectionCard>
    </div>
  );
}

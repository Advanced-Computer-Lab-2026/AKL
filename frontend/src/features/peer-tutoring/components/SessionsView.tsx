import * as React from "react";

import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMySessions } from "../api";
import { plural } from "../labels";
import { OpenSessionsPanel } from "./OpenSessionsPanel";
import { PastSessionRow } from "./PastSessionRow";
import { SessionAction } from "./SessionAction";
import { SessionCard } from "./SessionCard";
import { SessionList } from "./SessionList";

/** The student's own sessions (coming up and past, to rate), then the sessions they can join. */
export function SessionsView() {
  const mine = useApiResource(fetchMySessions);
  /** Bumped when the student leaves a session here, so it shows up again among those to join. */
  const [openVersion, refreshOpen] = React.useReducer((n: number) => n + 1, 0);
  const handleMineChange = () => {
    mine.refresh();
    refreshOpen();
  };
  const toRate =
    mine.state.status === "ready"
      ? mine.state.data.past.filter((session) => session.canReview && !session.myReview).length
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title="Your sessions"
        aside={
          mine.state.status === "ready" && (
            <span className="text-sm text-muted-foreground">
              {plural(mine.state.data.upcoming.length, "session")} coming up
            </span>
          )
        }
      >
        <ResourceContent state={mine.state} onRetry={mine.reload} loadingLabel="Loading your sessions">
          {({ upcoming }) => (
            <SessionList
              sessions={upcoming}
              empty="You haven't joined any sessions yet. Pick one below."
            >
              {(session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  action={<SessionAction session={session} onChange={handleMineChange} />}
                />
              )}
            </SessionList>
          )}
        </ResourceContent>
      </SectionCard>

      <OpenSessionsPanel version={openVersion} onJoined={mine.refresh} />

      {mine.state.status === "ready" && mine.state.data.past.length > 0 && (
        <SectionCard
          title="Past sessions"
          aside={
            toRate > 0 && (
              <span className="rounded-full bg-pill-urgent px-3 py-1 text-xs font-semibold text-pill-urgent-foreground">
                {plural(toRate, "session")} to rate
              </span>
            )
          }
        >
          <ul className="flex flex-col gap-3">
            {mine.state.data.past.map((session) => (
              <PastSessionRow key={session.id} session={session} onReviewed={mine.refresh} />
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

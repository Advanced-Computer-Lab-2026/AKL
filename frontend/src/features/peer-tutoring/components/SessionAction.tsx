import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { peerSessionPath } from "@/lib/routes";

import { joinSession, leaveSession } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { PeerSession } from "../types";

interface SessionActionProps {
  session: PeerSession;
  /** Called after joining or leaving, to reload the list. */
  onChange: () => void;
  /** The main action on a page (a session's own page) rather than a list row. */
  isPrimary?: boolean;
}

/** Join, leave, or manage (for its tutor) a session that hasn't started yet. */
export function SessionAction({ session, onChange, isPrimary = false }: SessionActionProps) {
  const { run, isBusy } = usePeerAction();

  if (session.phase !== "UPCOMING") return null;
  if (session.isMine) {
    return isPrimary ? null : (
      <Button variant="outline" size="lg" nativeButton={false} render={<Link to={peerSessionPath(session.id)} />}>
        Manage
      </Button>
    );
  }
  if (session.isJoined) {
    return (
      <Button
        variant="outline"
        size="lg"
        disabled={isBusy}
        onClick={() => run((token) => leaveSession(token, session.id), "You left the session.", onChange)}
      >
        {isBusy ? "Leaving…" : "Leave"}
      </Button>
    );
  }
  if (session.seatsLeft === 0) {
    return (
      <Button variant="outline" size="lg" disabled>
        Full
      </Button>
    );
  }
  return (
    <Button
      variant={isPrimary ? "default" : "secondary"}
      size="lg"
      disabled={isBusy}
      onClick={() =>
        run(
          (token) => joinSession(token, session.id),
          `You joined "${session.title}".`,
          onChange,
        )
      }
    >
      {isBusy ? "Joining…" : "Join session"}
    </Button>
  );
}

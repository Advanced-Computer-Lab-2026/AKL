import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { PEER_TUTORING_PATH } from "@/lib/routes";

const COPY = {
  STUDENT: {
    message:
      "Your chat with your advisor appears once you have an advisor, and each peer-tutoring session you book or tutor gets a group chat of its own.",
    action: { label: "Browse peer tutoring", to: PEER_TUTORING_PATH },
  },
  ADVISOR: {
    message:
      "A chat appears here when one of your advising students writes to you, or when you open one from the Advising Students page.",
    action: { label: "Go to advising students", to: "/advisor/students" },
  },
  OTHER: {
    message:
      "Chats are between students and their advisors, and inside peer-tutoring sessions. Your role doesn't take part in them, so there is nothing to show here.",
    action: null,
  },
} as const;

/** Shown instead of the two panes when the user has no chats, saying how to get one. */
export function MessagesEmptyState() {
  const { user } = useAuth();
  const copy =
    COPY[
      user?.role === "STUDENT" || user?.role === "ADVISOR" ? user.role : "OTHER"
    ];

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center rounded-2xl border border-dashed border-border p-6">
      <ListEmptyState
        size="section"
        imageSrc="/jadwal-pinning-note.svg"
        title="No chats yet"
        message={copy.message}
        className="m-0"
      >
        {copy.action && (
          <Button variant="outline" render={<Link to={copy.action.to} />}>
            {copy.action.label}
          </Button>
        )}
      </ListEmptyState>
    </div>
  );
}

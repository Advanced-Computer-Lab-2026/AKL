import { useNavigate, useParams, useSearchParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { MessagesView } from "@/features/messaging";
import { MESSAGES_PATH, messagePath } from "@/lib/routes";

/** Advisor chats and tutoring session chats, with video calls. */
export function MessagesPage() {
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {/* An open chat on a phone gets the whole screen; its own header says who it's with. */}
      <div className={conversationId ? "max-lg:hidden" : undefined}>
        <PageHeader title="Messages" description="Chat with your advisor and your tutoring sessions." />
      </div>
      <MessagesView
        activeId={conversationId}
        target={{
          sessionId: params.get("session") ?? undefined,
          studentId: params.get("student") ?? undefined,
          advisor: params.has("advisor"),
        }}
        onSelect={(id, replace) => navigate(id ? messagePath(id) : MESSAGES_PATH, { replace })}
      />
    </div>
  );
}

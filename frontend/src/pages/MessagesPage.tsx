import { useNavigate, useParams, useSearchParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { MessagesView, MessagingRulesDialog } from "@/features/messaging";
import { MESSAGES_PATH, messagePath } from "@/lib/routes";

/** Advisor chats and tutoring session chats, with video calls. */
export function MessagesPage() {
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  return (
    <div
      // Fills the screen below the phone header, above the room kept for the Ask No'ta button.
      className="flex h-[calc(100svh-9.75rem)] min-h-[28rem] flex-none flex-col gap-6 lg:h-[calc(100svh-6.75rem)]"
    >
      {/* An open chat on a phone hides the page title, so the chat gets the room. */}
      <div className={conversationId ? "max-lg:hidden" : undefined}>
        <PageHeader
          title="Messages"
          description="Chat with your advisor and your tutoring sessions."
          action={<MessagingRulesDialog />}
        />
      </div>
      <MessagesView
        activeId={conversationId}
        target={{
          sessionId: params.get("session") ?? undefined,
          studentId: params.get("student") ?? undefined,
          advisor: params.has("advisor"),
        }}
        onSelect={(id, replace) =>
          navigate(id ? messagePath(id) : MESSAGES_PATH, { replace })
        }
      />
    </div>
  );
}

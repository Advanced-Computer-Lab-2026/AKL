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
    <div className="flex h-[calc(100svh-9.5rem)] lg:h-[calc(100svh-6.5rem)] min-h-[28rem] flex-none flex-col gap-6">
      <PageHeader
        title="Messages"
        description="Chat with your advisor and your tutoring sessions."
        action={<MessagingRulesDialog />}
      />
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

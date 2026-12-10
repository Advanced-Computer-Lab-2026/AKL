import { useParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { fetchSession, SessionDetailView } from "@/features/peer-tutoring";
import { useApiResource } from "@/hooks/useApiResource";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { PEER_SESSIONS_PATH } from "@/lib/routes";

/** One peer tutoring session: details, and join, rate or manage it. */
export function PeerSessionPage() {
  const { sessionId = "" } = useParams();
  const resource = useApiResource(fetchSession, sessionId);
  const goBack = useBackNavigation(PEER_SESSIONS_PATH);
  const session = resource.state.status === "ready" ? resource.state.data : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        onBack={goBack}
        backLabel="Back"
        title={session?.title ?? "Session"}
        description={
          session
            ? session.isMine
              ? `Your ${session.course.code} session`
              : `${session.course.code} with ${session.tutor.fullName}`
            : undefined
        }
      />
      <ResourceContent state={resource.state} onRetry={resource.reload} loadingLabel="Loading the session">
        {(data) => <SessionDetailView key={`${data.id}-${data.status}`} session={data} onChange={resource.refresh} />}
      </ResourceContent>
    </div>
  );
}

import { useParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { fetchTutor, TutorDetailView } from "@/features/peer-tutoring";
import { useApiResource } from "@/hooks/useApiResource";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { PEER_TUTORING_PATH } from "@/lib/routes";

/** One tutor: their course, ratings, reviews and upcoming sessions. */
export function PeerTutorPage() {
  const { offerId = "" } = useParams();
  const resource = useApiResource(fetchTutor, offerId);
  const goBack = useBackNavigation(PEER_TUTORING_PATH);
  const tutor = resource.state.status === "ready" ? resource.state.data : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        onBack={goBack}
        backLabel="Back"
        title={tutor?.tutor.fullName ?? "Tutor"}
        description={tutor ? `Tutors ${tutor.course.code} · ${tutor.course.name}` : undefined}
      />
      <ResourceContent state={resource.state} onRetry={resource.reload} loadingLabel="Loading the tutor">
        {(data) => <TutorDetailView tutor={data} onChange={resource.refresh} />}
      </ResourceContent>
    </div>
  );
}

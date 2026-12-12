import { Outlet } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";
import {
  PEER_PARTNERS_PATH,
  PEER_SESSIONS_PATH,
  PEER_TEACHING_PATH,
  PEER_TUTORING_PATH,
} from "@/lib/routes";

const TABS = [
  { label: "Find a tutor", to: PEER_TUTORING_PATH },
  { label: "Sessions", to: PEER_SESSIONS_PATH },
  { label: "Teaching", to: PEER_TEACHING_PATH },
  { label: "Study partners", to: PEER_PARTNERS_PATH },
] as const;

/**
 * Peer tutoring: students tutor courses they passed, run sessions other
 * students join and rate (ratings rank the tutors), and pair up one to one as
 * study partners. One tab each.
 */
export function PeerTutoringPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Peer Tutoring"
        description="Learn from students who aced a course, and teach the ones you did."
      />
      <RecordTabs label="Peer tutoring" tabs={TABS} />
      <Outlet />
    </div>
  );
}

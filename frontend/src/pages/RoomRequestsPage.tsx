import { Outlet } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";
import {
  COORDINATOR_ROOM_BOARD_PATH,
  COORDINATOR_ROOM_REQUESTS_PATH,
} from "@/lib/routes";

const TABS = [
  { label: "Requests", to: COORDINATOR_ROOM_REQUESTS_PATH },
  { label: "Room board", to: COORDINATOR_ROOM_BOARD_PATH },
] as const;

/**
 * Room requests: students ask for a type of room on a day and period; the coordinator gives each
 * one a room or rejects it with a note. The board shows what is left.
 */
export function RoomRequestsPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Room Requests"
        description="Give each student a room of the type they asked for, or reject the request with a note."
      />
      <RecordTabs label="Room requests" tabs={TABS} />
      <Outlet />
    </div>
  );
}

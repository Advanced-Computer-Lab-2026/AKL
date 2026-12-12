import { PageHeader } from "@/components/PageHeader";
import { ReserveRoomView } from "@/features/room-reservations";

/** A student asks for a room type on a free day and period, and follows the coordinator's decision. */
export function ReserveRoomPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Reserve a Room"
        description="Ask for a room to study, work on a project or meet a TA. The coordinator gives you a room, and you're notified."
      />
      <ReserveRoomView />
    </div>
  );
}

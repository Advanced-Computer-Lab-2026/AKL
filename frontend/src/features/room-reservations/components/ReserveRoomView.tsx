import * as React from "react";
import { DoorOpen } from "lucide-react";

import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";

import {
  fetchAvailability,
  fetchMyRoomRequests,
  type RoomType,
} from "../api";
import { whenLabel, weekLabel } from "../labels";
import { AvailabilityGrid, type Pick } from "./AvailabilityGrid";
import { MyRoomRequests } from "./MyRoomRequests";
import { ReserveRoomDialog } from "./ReserveRoomDialog";
import { RoomTypePicker } from "./RoomTypePicker";

/**
 * The student's room reservations: choose a room type, then a free day and period, then Reserve a
 * room (a popup asks why). The requests and their decisions sit beside it.
 */
export function ReserveRoomView() {
  const [roomType, setRoomType] = React.useState<RoomType>("LECTURE_ROOM");
  const [selected, setSelected] = React.useState<Pick | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [includesEarlierWeeks, setIncludesEarlierWeeks] = React.useState(false);
  const availability = useApiResource(fetchAvailability, roomType);
  const mine = useApiResource(
    fetchMyRoomRequests,
    includesEarlierWeeks ? "all" : "week",
  );

  const refresh = () => {
    setSelected(null);
    availability.reload();
    mine.reload();
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <SectionCard
        title="Find a room"
        aside={
          availability.state.status === "ready" && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {weekLabel(availability.state.data.week)}
            </p>
          )
        }
        className="min-w-0 gap-5"
      >
        <RoomTypePicker
          value={roomType}
          onChange={(next) => {
            setRoomType(next);
            setSelected(null);
          }}
        />
        <ResourceContent
          state={availability.state}
          onRetry={availability.reload}
          loadingLabel="Loading free periods"
        >
          {(data) => {
            const left = data.quota.limit - data.quota.used;
            const day = selected && data.days.find((d) => d.day === selected.day);
            const cell = day?.periods.find((p) => p.period === selected?.period);
            return (
              <>
                <AvailabilityGrid
                  availability={data}
                  selected={selected}
                  onSelect={setSelected}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-container bg-muted px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {selected && cell
                        ? whenLabel(selected.day, cell.start, cell.end)
                        : "Choose a free day and period"}
                    </p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {left > 0
                        ? `${left} of ${data.quota.limit} requests left this week`
                        : `You've used all ${data.quota.limit} requests this week. Cancel a pending one or wait for next week.`}
                    </p>
                  </div>
                  <Button
                    size="lg"
                    disabled={!selected || left < 1}
                    onClick={() => setIsDialogOpen(true)}
                  >
                    <DoorOpen data-icon="inline-start" aria-hidden="true" />
                    Reserve a room
                  </Button>
                </div>
                {selected && isDialogOpen && (
                  <ReserveRoomDialog
                    key={`${selected.day}-${selected.period}`}
                    open
                    onOpenChange={setIsDialogOpen}
                    availability={data}
                    initial={selected}
                    onSent={() => {
                      setIsDialogOpen(false);
                      refresh();
                    }}
                  />
                )}
              </>
            );
          }}
        </ResourceContent>
      </SectionCard>

      <ResourceContent
        state={mine.state}
        onRetry={mine.reload}
        loadingLabel="Loading your requests"
      >
        {({ requests }) => (
          <MyRoomRequests
            requests={requests}
            includesEarlierWeeks={includesEarlierWeeks}
            onToggleEarlier={() => setIncludesEarlierWeeks((value) => !value)}
            onChanged={refresh}
          />
        )}
      </ResourceContent>
    </div>
  );
}

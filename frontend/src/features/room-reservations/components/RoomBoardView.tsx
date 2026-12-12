import * as React from "react";

import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { useApiResource } from "@/hooks/useApiResource";
import { cn } from "@/lib/utils";

import {
  fetchRoomBoard,
  type BoardCell,
  type RoomDay,
  type RoomType,
} from "../api";
import { ROOM_TYPES, whenLabel, weekLabel } from "../labels";
import { BoardCellDialog } from "./BoardCellDialog";
import { PeriodGrid } from "./PeriodGrid";

/** What one period of the board says, in words as well as colour. */
function cellStatus({ total, remaining }: BoardCell) {
  if (total === 0) {
    return { text: "No room", tone: "border-transparent bg-muted text-muted-foreground" };
  }
  if (remaining === 0) {
    return {
      text: "Full",
      tone: "border-transparent bg-failed-soft text-failed-soft-foreground",
    };
  }
  if (remaining < total) {
    return {
      text: `${remaining} of ${total} left`,
      tone: "border-transparent bg-pill text-pill-foreground",
    };
  }
  return { text: `${total} left`, tone: "border-border bg-card" };
}

/** The week for one room type: how much is free in each period, from the rooms and the schedule. */
export function RoomBoardView() {
  const [roomType, setRoomType] = React.useState<RoomType>("LECTURE_ROOM");
  const board = useApiResource(fetchRoomBoard, roomType);
  const [opened, setOpened] = React.useState<{ day: RoomDay; cell: BoardCell } | null>(null);

  return (
    <SectionCard
      title="Rooms this week"
      aside={
        board.state.status === "ready" && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {weekLabel(board.state.data.week)}
          </p>
        )
      }
      className="min-w-0 gap-5"
    >
      <div className="max-w-xs">
        <SelectField
          id="board-room-type"
          label="Room type"
          value={roomType}
          onChange={(event) => setRoomType(event.target.value as RoomType)}
        >
          {ROOM_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      <ResourceContent
        state={board.state}
        onRetry={board.reload}
        loadingLabel="Loading the room board"
      >
        {(data) => (
          <>
            <PeriodGrid
              caption="Places left in each period this week"
              days={data.days}
              renderCell={(day, cell) => {
                const { text, tone } = cellStatus(cell);
                return (
                  <button
                    type="button"
                    onClick={() => setOpened({ day, cell })}
                    aria-label={`${whenLabel(day, cell.start, cell.end)}: ${text}, ${cell.rooms.length} ${cell.rooms.length === 1 ? "room" : "rooms"} free. Show the rooms`}
                    className={cn(
                      "flex h-14 w-full cursor-pointer flex-col items-center justify-center rounded-control border px-1 text-xs font-semibold tabular-nums transition-[filter] outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
                      tone,
                    )}
                  >
                    <span>{text}</span>
                    {cell.rooms.length > 0 && (
                      <span className="font-normal">
                        {cell.rooms.length} {cell.rooms.length === 1 ? "room" : "rooms"}
                      </span>
                    )}
                  </button>
                );
              }}
            />
            <p className="text-sm text-muted-foreground">
              Click a period to see its free rooms and the places left in each. A
              room counts only when it is open and has no class then; each accepted
              request takes one place from the room it is given.
            </p>
            <BoardCellDialog
              roomType={roomType}
              open={opened}
              onClose={() => setOpened(null)}
            />
          </>
        )}
      </ResourceContent>
    </SectionCard>
  );
}

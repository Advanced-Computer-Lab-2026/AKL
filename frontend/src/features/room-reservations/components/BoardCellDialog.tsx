import { Dialog } from "@/components/Dialog";

import type { BoardCell, RoomDay, RoomType } from "../api";
import { ROOM_TYPE_LABEL, periodName, whenLabel } from "../labels";

interface BoardCellDialogProps {
  roomType: RoomType;
  /** The day and period that was opened; null while closed. */
  open: { day: RoomDay; cell: BoardCell } | null;
  onClose: () => void;
}

/** The rooms free in one period, each with how many of its places are taken and how many are left. */
export function BoardCellDialog({ roomType, open, onClose }: BoardCellDialogProps) {
  const cell = open?.cell;
  return (
    <Dialog
      open={open !== null}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={open ? whenLabel(open.day, open.cell.start, open.cell.end) : ""}
      subtitle={cell ? `${ROOM_TYPE_LABEL[roomType]} · ${periodName(cell.period)}` : undefined}
      compact
    >
      {cell &&
        (cell.rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No room of this type is free then: each is either in a class or closed.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold tabular-nums">
              {cell.remaining} spots left in {cell.rooms.length}{" "}
              {cell.rooms.length === 1 ? "room" : "rooms"}
            </p>
            <div className="overflow-hidden rounded-container border border-border">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Free rooms and the places left in each
                </caption>
                <thead className="bg-muted text-left">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Room
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Taken
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Spots left
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {cell.rooms.map((room) => (
                    <tr key={room.id}>
                      <th scope="row" className="px-3 py-2 text-left font-semibold">
                        {room.name}
                      </th>
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {room.used} of {room.capacity}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {room.remaining === 0
                          ? "Full"
                          : `${room.remaining} spots left`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
    </Dialog>
  );
}

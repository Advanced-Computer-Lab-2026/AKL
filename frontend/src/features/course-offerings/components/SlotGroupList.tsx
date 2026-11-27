import { CalendarOff, Pencil, Trash2 } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";

import { DAY_LABEL, SLOT_TYPE_LABEL } from "../labels";
import type { SlotGroup } from "../types";
import { formatClockRange } from "@/lib/dateTime";

interface SlotGroupListProps {
  slots: readonly SlotGroup[];
  onEdit?: (slot: SlotGroup) => void;
  /** Without edit and delete, the list is read-only and has no Actions column. */
  onDelete?: (slotId: string) => void;
}

export function SlotGroupList({ slots, onEdit, onDelete }: SlotGroupListProps) {
  const isEditable = Boolean(onEdit || onDelete);
  const allColumns: DataTableColumn<SlotGroup>[] = [
    {
      key: "type",
      header: "Type",
      className: "w-[12%]",
      cell: (s) => (
        <span className="font-semibold text-foreground">
          {SLOT_TYPE_LABEL[s.type] || s.type}
        </span>
      ),
    },
    {
      key: "day",
      header: "Day",
      className: "w-[12%]",
      cell: (s) => DAY_LABEL[s.day] || s.day,
    },
    {
      key: "time",
      header: "Time",
      className: "w-[20%]",
      cell: (s) => (
        <span className="font-mono text-xs">
          {formatClockRange(s.startTime, s.endTime)}
        </span>
      ),
    },
    {
      key: "room",
      header: "Room",
      className: "w-[14%]",
      cell: (s) => <span className="font-mono font-medium">{s.room}</span>,
    },
    {
      key: "capacity",
      header: "Capacity",
      className: "w-[18%]",
      cell: (s) => {
        const remaining =
          s.remainingCapacity !== undefined
            ? s.remainingCapacity
            : Math.max(0, (s.maxCapacity || 0) - (s.assignedCount || 0));
        return (
          <span className="text-sm">
            <span className="font-semibold">{s.assignedCount || 0}</span> /{" "}
            {s.maxCapacity}{" "}
            <span className="text-xs text-muted-foreground">
              ({remaining} left)
            </span>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "w-[24%] text-right",
      cell: (s) => {
        const id = s.id || (s as unknown as Record<string, string>)._id || "";
        const hasAssigned = (s.assignedCount || 0) > 0;
        return (
          <div className="flex justify-end gap-2">
            {onEdit && (
              <Button
                variant="ghost"
                size="icon-sm"
                title="Edit"
                onClick={() => onEdit(s)}
              >
                <Pencil />
                <span className="sr-only">Edit slot</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive"
              disabled={hasAssigned}
              title={
                hasAssigned
                  ? `Cannot delete: ${s.assignedCount} student(s) currently assigned (Req 26)`
                  : "Delete slot"
              }
              onClick={() => onDelete?.(id)}
            >
              <Trash2 />
              <span className="sr-only">Delete slot</span>
            </Button>
          </div>
        );
      },
    },
  ];
  const columns = allColumns.filter(
    (column) => isEditable || column.key !== "actions",
  );

  if (slots.length === 0) {
    return (
      <ListEmptyState
        icon={CalendarOff}
        message="No timetable slots yet. Add one to get started."
      />
    );
  }

  // The page already pages the slots and shows the pager in the panel's footer.
  return (
    <DataTable
      caption="Course Timetable Slots"
      columns={columns}
      rows={slots}
      getRowKey={(s) => s.id || (s as unknown as Record<string, string>)._id}
      tableFixed
    />
  );
}

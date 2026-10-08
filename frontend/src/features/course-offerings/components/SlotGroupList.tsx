import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import type { SlotGroup } from "../types";

interface SlotGroupListProps {
  slots: readonly SlotGroup[];
  onEdit: (slot: SlotGroup) => void;
  onDelete: (slotId: string) => void;
}

export function SlotGroupList({ slots, onEdit, onDelete }: SlotGroupListProps) {
  const columns: DataTableColumn<SlotGroup>[] = [
    {
      key: "type",
      header: "Type",
      cell: (s) => s.type,
    },
    {
      key: "group",
      header: "Group",
      cell: (s) => `Group ${s.groupNumber}`,
    },
    {
      key: "day",
      header: "Day",
      cell: (s) => s.day,
    },
    {
      key: "time",
      header: "Time",
      cell: (s) => `${s.startTime} - ${s.endTime}`,
    },
    {
      key: "room",
      header: "Room",
      cell: (s) => s.room,
    },
    {
      key: "capacity",
      header: "Capacity",
      cell: (s) => `${s.assignedCount || 0} assigned / ${s.maxCapacity} max`,
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (s) => {
        const id = s.id || (s as Record<string, string>)._id;
        const hasAssigned = (s.assignedCount || 0) > 0;
        return (
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => onEdit(s)}>Edit</Button>
            <Button 
              variant="outline" 
              size="sm" 
              disabled={hasAssigned}
              title={hasAssigned ? `Cannot delete: ${s.assignedCount} student(s) currently assigned (Req 26)` : "Delete slot"}
              onClick={() => onDelete(id)}
            >
              Delete
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      caption="Slot Groups"
      columns={columns}
      rows={slots}
      getRowKey={(s) => s.id || (s as Record<string, string>)._id}
    />
  );
}

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import { formatSeats, formatSlotTime, SLOT_TYPE_LABEL } from "../labels";
import type { SlotAlternative, SlotComparison as Comparison } from "../types";
import { SlotChoice } from "./SlotChoice";

type ComparisonRow =
  | { kind: "current"; slot: NonNullable<Comparison["current"]> }
  | { kind: "option"; slot: SlotAlternative };

interface SlotComparisonProps {
  comparison: Comparison;
  /** The group chosen to move into, or null. */
  selectedId: string | null;
  onSelect: (slotId: string) => void;
}

function TimetableCell({ row }: { row: ComparisonRow }) {
  if (row.kind === "current") {
    return (
      <span className="text-sm text-muted-foreground">
        Where the student is now
      </span>
    );
  }
  const { slot } = row;
  if (slot.problem?.code === "ALREADY_HELD") {
    return (
      <span className="text-sm text-muted-foreground">
        {slot.problem.message}
      </span>
    );
  }
  if (slot.clashes.length === 0)
    return <StatusPill tone="on">No clash</StatusPill>;

  return (
    <div className="flex flex-col items-start gap-1">
      <StatusPill tone="off">
        {slot.clashes.length === 1 ? "Clash" : `${slot.clashes.length} clashes`}
      </StatusPill>
      <ul className="text-sm">
        {slot.clashes.map((clash) => (
          <li
            key={`${clash.courseCode}-${clash.type}-${clash.day}-${clash.startTime}`}
          >
            Overlaps {clash.courseCode}{" "}
            {SLOT_TYPE_LABEL[clash.type].toLowerCase()} ·{" "}
            <span className="tabular-nums">{formatSlotTime(clash)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Req 47: the student's current slot beside every other group of the same
 * course and component, with the seats left in each and the timetable clashes
 * it would cause. Groups that are full or overlap can't be chosen, and the
 * table says why.
 */
export function SlotComparison({
  comparison,
  selectedId,
  onSelect,
}: SlotComparisonProps) {
  const rows: ComparisonRow[] = [
    ...(comparison.current
      ? [{ kind: "current", slot: comparison.current } as const]
      : []),
    ...comparison.alternatives.map(
      (slot) => ({ kind: "option", slot }) as const,
    ),
  ];

  const columns: DataTableColumn<ComparisonRow>[] = [
    {
      key: "choose",
      header: "Choose",
      isCardAside: true,
      cell: (row) =>
        row.kind === "option" ? (
          <SlotChoice
            isChecked={selectedId === row.slot.id}
            isDisabled={!row.slot.isSelectable}
            label={`Move the student to group ${row.slot.groupNumber}${row.slot.isSelectable ? "" : " (not available)"}`}
            onSelect={() => onSelect(row.slot.id)}
          />
        ) : (
          <span aria-hidden="true" className="text-muted-foreground">
            —
          </span>
        ),
    },
    {
      key: "group",
      header: "Group",
      isRowHeader: true,
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Group {row.slot.groupNumber}</span>
          {row.kind === "current" && <StatusPill>Current</StatusPill>}
        </div>
      ),
    },
    {
      key: "time",
      header: "Day and time",
      className: "tabular-nums",
      cell: (row) => formatSlotTime(row.slot),
    },
    { key: "room", header: "Room", cell: (row) => row.slot.room },
    {
      key: "seats",
      header: "Seats left",
      className: "tabular-nums",
      cell: (row) =>
        row.slot.seatsLeft === 0 ? (
          <StatusPill tone="off">Full</StatusPill>
        ) : (
          formatSeats(row.slot.seatsLeft, row.slot.maxCapacity)
        ),
    },
    {
      key: "timetable",
      header: "Timetable",
      cell: (row) => <TimetableCell row={row} />,
    },
  ];

  return (
    <SectionCard title="Compare slots">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Choose the group the student moves into. A group that is full or
          overlaps the rest of the student&apos;s schedule can&apos;t be chosen;
          its seats and clashes are checked again when you approve.
        </p>
        {comparison.approveBlock && (
          <Alert variant="info">{comparison.approveBlock.message}</Alert>
        )}
        {comparison.alternatives.length === 0 ? (
          <Alert variant="info">
            This course has no other{" "}
            {comparison.current
              ? SLOT_TYPE_LABEL[comparison.current.type].toLowerCase()
              : "component"}{" "}
            groups to move to.
          </Alert>
        ) : null}
        <div
          role="radiogroup"
          aria-label="The group to move the student to"
          className="overflow-hidden rounded-large border border-border"
        >
          <DataTable
            caption="The current slot and the groups the student could move to"
            columns={columns}
            rows={rows}
            getRowKey={(row) => `${row.kind}-${row.slot.id}`}
            minWidthClass="min-w-[44rem]"
          />
        </div>
      </div>
    </SectionCard>
  );
}

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import { formatSeats, formatSlotTime, SLOT_TYPE_LABEL } from "../labels";
import type { SlotAlternative, SlotComparison as Comparison } from "../types";
import { SlotChoice } from "./SlotChoice";

type ComparisonRow = { kind: "option"; slot: SlotAlternative };

interface SlotComparisonProps {
  comparison: Comparison;
  /** The group chosen to move into, or null. */
  selectedId: string | null;
  onSelect: (slotId: string) => void;
}

function TimetableCell({ row }: { row: ComparisonRow }) {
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
  const rows: ComparisonRow[] = comparison.alternatives.map(
    (slot) => ({ kind: "option", slot }) as const,
  );
  const { current } = comparison;

  const columns: DataTableColumn<ComparisonRow>[] = [
    {
      key: "choose",
      header: "Choose",
      isCardAside: true,
      cell: (row) => (
        <SlotChoice
          isChecked={selectedId === row.slot.id}
          isDisabled={!row.slot.isSelectable}
          label={`Move the student to group ${row.slot.groupNumber}${row.slot.isSelectable ? "" : " (not available)"}`}
          onSelect={() => onSelect(row.slot.id)}
        />
      ),
    },
    {
      key: "group",
      header: "Group",
      isRowHeader: true,
      cell: (row) => (
        <span className="font-semibold">Group {row.slot.groupNumber}</span>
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
        {current && (
          <section
            aria-label="The student's current slot"
            className="rounded-lg border border-primary/40 bg-muted/50 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">Current slot</h3>
              <StatusPill>Group {current.groupNumber}</StatusPill>
            </div>
            <p className="mt-2 text-sm tabular-nums">
              {formatSlotTime(current)} · {current.room}
            </p>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {formatSeats(current.seatsLeft, current.maxCapacity)} seats left
            </p>
          </section>
        )}
        <div
          role="radiogroup"
          aria-label="The group to move the student to"
          className="-mx-5 -mb-5 sm:-mx-6 sm:-mb-6"
        >
          <DataTable
            caption="The groups the student could move to"
            columns={columns}
            rows={rows}
            getRowKey={(row) => row.slot.id}
            isRowMuted={(row) => !row.slot.isSelectable}
            minWidthClass="min-w-[44rem]"
          />
        </div>
      </div>
    </SectionCard>
  );
}

import * as React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import type { GroupSchedule } from "../types";
import { groupLabel } from "../utils";

type SortKey = "major" | "semester" | "groupNumber" | "courses";

const COLUMNS: { key: SortKey; header: string }[] = [
  { key: "major", header: "Major" },
  { key: "semester", header: "Semester" },
  { key: "groupNumber", header: "Group" },
  { key: "courses", header: "Courses" },
];

function sortValue(group: GroupSchedule, key: SortKey) {
  return key === "courses" ? group.entries.length : group[key];
}

interface GroupTableProps {
  groups: GroupSchedule[];
  /** The group whose schedule is shown beside the table. */
  selectedId: string | null;
  onSelect: (groupId: string) => void;
  /** Builds the edit link for a group schedule. */
  getEditHref: (groupId: string) => string;
}

export function GroupTable({
  groups,
  selectedId,
  onSelect,
  getEditHref,
}: GroupTableProps) {
  const [sort, setSort] = React.useState<{ key: SortKey; isDesc: boolean }>({
    key: "semester",
    isDesc: false,
  });

  const rows = [...groups].sort((a, b) => {
    const x = sortValue(a, sort.key);
    const y = sortValue(b, sort.key);
    const order =
      typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return (
      (sort.isDesc ? -order : order) ||
      a.major.localeCompare(b.major) ||
      a.semester - b.semester ||
      a.groupNumber - b.groupNumber
    );
  });

  const toggleSort = (key: SortKey) =>
    setSort((current) => ({
      key,
      isDesc: current.key === key && !current.isDesc,
    }));

  return (
    <SectionCard className="overflow-hidden p-0 sm:p-0 xl:min-h-0">
      <div className="relative min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Group schedules (shared lectures) for the current term. Select a row
            to preview its schedule.
          </caption>
          <thead className="sticky top-0 z-10">
            <tr className="border-y border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {COLUMNS.map(({ key, header }, index) => {
                const isActive = sort.key === key;
                const Icon = !isActive
                  ? ChevronsUpDown
                  : sort.isDesc
                    ? ArrowDown
                    : ArrowUp;
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={
                      isActive
                        ? sort.isDesc
                          ? "descending"
                          : "ascending"
                        : "none"
                    }
                    className={cn("px-4 py-2", index === 0 && "pl-5 sm:pl-6")}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(key)}
                      className="flex items-center gap-1 uppercase outline-none hover:text-foreground focus-visible:text-foreground"
                    >
                      {header}
                      <Icon className="size-3.5" aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="px-4 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((group) => {
              const isSelected = group._id === selectedId;
              return (
                <tr
                  key={group._id}
                  onClick={() => onSelect(group._id)}
                  aria-selected={isSelected}
                  className={cn(
                    "cursor-pointer border-b border-border last:border-b-0 hover:bg-muted/60",
                    isSelected && "bg-muted",
                  )}
                >
                  <th
                    scope="row"
                    className="py-3 pr-4 pl-5 font-medium sm:pl-6"
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(group._id)}
                      aria-pressed={isSelected}
                      className="outline-none focus-visible:underline"
                    >
                      {group.major}
                    </button>
                  </th>
                  <td className="px-4 py-3">{group.semester}</td>
                  <td className="px-4 py-3">{group.groupNumber}</td>
                  <td className="px-4 py-3">{group.entries.length}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={getEditHref(group._id)}
                      onClick={(event) => event.stopPropagation()}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Edit
                      <span className="sr-only"> {groupLabel(group)}</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

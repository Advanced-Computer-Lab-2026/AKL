import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  FilterX,
  Pencil,
  Trash2,
} from "lucide-react";

import { SectionCard } from "@/components/SectionCard";
import { TransitionLink } from "@/components/TransitionLink";
import { Button } from "@/components/ui/button";
import type { ListSort } from "@/hooks/useServerSortedPage";
import { cn } from "@/lib/utils";

import type { GroupSchedule } from "../types";
import { groupLabel } from "../utils";

export type GroupSortKey = "major" | "semester" | "groupNumber" | "courses";

const COLUMNS: {
  key: GroupSortKey;
  header: string;
  /** Shorter header for phones. */
  short?: string;
  /** Left out on phones so the row's buttons fit. */
  isWideOnly?: boolean;
}[] = [
  { key: "major", header: "Major" },
  { key: "semester", header: "Semester", short: "Sem" },
  { key: "groupNumber", header: "Group" },
  { key: "courses", header: "Courses", isWideOnly: true },
];

export const DEFAULT_GROUP_SORT: ListSort<GroupSortKey> = {
  key: "semester",
  isDesc: false,
};
const DEFAULT_SORT = DEFAULT_GROUP_SORT;

interface GroupTableProps {
  groups: GroupSchedule[];
  /** Applied by the server across all pages. */
  sort: ListSort<GroupSortKey>;
  onSortChange: (sort: ListSort<GroupSortKey>) => void;
  /** The group whose schedule is shown beside the table. */
  selectedId: string | null;
  onSelect: (groupId: string) => void;
  /** Builds the edit link for a group schedule. */
  getEditHref: (groupId: string) => string;
  onDelete: (group: GroupSchedule) => void;
  /** Pinned under the rows inside the card, e.g. pagination. */
  footer?: React.ReactNode;
}

export function GroupTable({
  groups,
  sort,
  onSortChange,
  selectedId,
  onSelect,
  getEditHref,
  onDelete,
  footer,
}: GroupTableProps) {
  const toggleSort = (key: GroupSortKey) =>
    onSortChange({ key, isDesc: sort.key === key && !sort.isDesc });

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
              {COLUMNS.map(({ key, header, short, isWideOnly }, index) => {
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
                    className={cn(
                      "px-2 py-2",
                      index === 0 && "pl-5 sm:pl-6",
                      isWideOnly && "hidden sm:table-cell",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(key)}
                      className="flex items-center gap-1 uppercase outline-none hover:text-foreground focus-visible:text-foreground"
                    >
                      {short ? (
                        <>
                          <span className="sm:hidden" aria-hidden="true">
                            {short}
                          </span>
                          <span className="sr-only sm:not-sr-only">
                            {header}
                          </span>
                        </>
                      ) : (
                        header
                      )}
                      <Icon className="size-3.5" aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="px-2 py-2 text-right">
                <span className="sr-only">Actions</span>
                {(sort.key !== DEFAULT_SORT.key ||
                  sort.isDesc !== DEFAULT_SORT.isDesc) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="-my-1 size-5 align-middle"
                    aria-label="Clear sorting"
                    title="Clear sorting"
                    onClick={() => onSortChange(DEFAULT_SORT)}
                  >
                    <FilterX />
                  </Button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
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
                    className="py-3 pr-2 pl-5 font-medium sm:pl-6"
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(group._id)}
                      aria-pressed={isSelected}
                      data-transition-source={group._id}
                      className="outline-none focus-visible:underline"
                    >
                      {group.major}
                    </button>
                  </th>
                  <td className="px-2 py-3">{group.semester}</td>
                  <td className="px-2 py-3">{group.groupNumber}</td>
                  <td className="hidden px-2 py-3 sm:table-cell">
                    {group.entries.length}
                  </td>
                  <td className="px-2 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit"
                        render={
                          <TransitionLink
                            to={getEditHref(group._id)}
                            sourceId={group._id}
                            onClick={(event) => event.stopPropagation()}
                          />
                        }
                      >
                        <Pencil />
                        <span className="sr-only">
                          Edit {groupLabel(group)}
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete"
                        className="text-destructive"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete(group);
                        }}
                      >
                        <Trash2 />
                        <span className="sr-only">
                          Delete {groupLabel(group)}
                        </span>
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer && (
        <div className="shrink-0 border-t border-border p-3">{footer}</div>
      )}
    </SectionCard>
  );
}

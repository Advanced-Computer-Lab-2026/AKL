import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  FilterX,
  Pencil,
  Trash2,
} from "lucide-react";
import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { ScheduleTemplate } from "../types";
import { groupLabel } from "../utils";

type SortKey =
  | "major"
  | "semester"
  | "groupNumber"
  | "templateIdentifier"
  | "courses"
  | "status";

const COLUMNS: { key: SortKey; header: string }[] = [
  { key: "major", header: "Major" },
  { key: "semester", header: "Sem" },
  { key: "groupNumber", header: "Grp" },
  { key: "templateIdentifier", header: "Tut" },
  { key: "courses", header: "Courses" },
  { key: "status", header: "Status" },
];

const DEFAULT_SORT = { key: "semester" as SortKey, isDesc: false };

function sortValue(template: ScheduleTemplate, key: SortKey) {
  switch (key) {
    case "courses":
      return template.entries.length;
    case "status":
      return template.publicationStatus;
    case "templateIdentifier":
      return template.templateIdentifier;
    default:
      return template.group?.[key] ?? "";
  }
}

interface TemplateTableProps {
  templates: ScheduleTemplate[];
  /** The template whose schedule is shown beside the table. */
  selectedId: string | null;
  onSelect: (templateId: string) => void;
  /** Builds the edit link for a template. */
  getEditHref: (templateId: string) => string;
  onDelete: (template: ScheduleTemplate) => void;
  /** Pinned under the rows inside the card, e.g. pagination. */
  footer?: React.ReactNode;
}

export function TemplateTable({
  templates,
  selectedId,
  onSelect,
  getEditHref,
  onDelete,
  footer,
}: TemplateTableProps) {
  const [sort, setSort] = React.useState<{ key: SortKey; isDesc: boolean }>(
    DEFAULT_SORT,
  );

  const rows = [...templates].sort((a, b) => {
    const x = sortValue(a, sort.key);
    const y = sortValue(b, sort.key);
    const order =
      typeof x === "string"
        ? x.localeCompare(String(y), undefined, { numeric: true })
        : x - Number(y);
    return (
      (sort.isDesc ? -order : order) ||
      (a.group?.major ?? "").localeCompare(b.group?.major ?? "") ||
      (a.group?.semester ?? 0) - (b.group?.semester ?? 0) ||
      (a.group?.groupNumber ?? 0) - (b.group?.groupNumber ?? 0) ||
      a.templateIdentifier.localeCompare(b.templateIdentifier, undefined, {
        numeric: true,
      })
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
            Schedule templates for the current term. Select a row to preview its
            schedule.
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
                    className={cn("px-2 py-2", index === 0 && "pl-5 sm:pl-6")}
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
                    onClick={() => setSort(DEFAULT_SORT)}
                  >
                    <FilterX />
                  </Button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((template) => {
              const isSelected = template._id === selectedId;
              const label = `template ${template.templateIdentifier}${template.group ? ` of ${groupLabel(template.group)}` : ""}`;
              return (
                <tr
                  key={template._id}
                  onClick={() => onSelect(template._id)}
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
                      onClick={() => onSelect(template._id)}
                      aria-pressed={isSelected}
                      className="outline-none focus-visible:underline"
                    >
                      {template.group?.major ?? "Unknown"}
                    </button>
                  </th>
                  <td className="px-2 py-3">{template.group?.semester}</td>
                  <td className="px-2 py-3">{template.group?.groupNumber}</td>
                  <td className="px-2 py-3">{template.templateIdentifier}</td>
                  <td className="px-2 py-3">{template.entries.length}</td>
                  <td className="px-2 py-3">
                    <StatusPill
                      tone={
                        template.publicationStatus === "PUBLISHED"
                          ? "published"
                          : "unpublished"
                      }
                    >
                      {template.publicationStatus === "PUBLISHED"
                        ? "Published"
                        : "Unpublished"}
                    </StatusPill>
                  </td>
                  <td className="px-2 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit"
                        render={
                          <Link
                            to={getEditHref(template._id)}
                            onClick={(event) => event.stopPropagation()}
                          />
                        }
                      >
                        <Pencil />
                        <span className="sr-only">Edit {label}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete"
                        className="text-destructive"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete(template);
                        }}
                      >
                        <Trash2 />
                        <span className="sr-only">Delete {label}</span>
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

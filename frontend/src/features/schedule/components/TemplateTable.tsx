import * as React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Link } from "react-router";

import { Highlight } from "@/components/Highlight";
import { SectionCard } from "@/components/SectionCard";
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
  { key: "semester", header: "Semester" },
  { key: "groupNumber", header: "Group" },
  { key: "templateIdentifier", header: "Template" },
  { key: "courses", header: "Courses" },
  { key: "status", header: "Status" },
];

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
  templates: readonly ScheduleTemplate[];
  /** Current search, to highlight what matched. */
  search: string;
  /** The template whose schedule is shown beside the table. */
  selectedId: string | null;
  onSelect: (templateId: string) => void;
  /** Builds the edit link for a template. */
  getEditHref: (templateId: string) => string;
}

export function TemplateTable({
  templates,
  search,
  selectedId,
  onSelect,
  getEditHref,
}: TemplateTableProps) {
  const [sort, setSort] = React.useState<{ key: SortKey; isDesc: boolean }>({
    key: "semester",
    isDesc: false,
  });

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
    <SectionCard title="Schedule templates" className="xl:min-h-0">
      <div className="relative -mx-5 min-h-0 overflow-auto sm:-mx-6">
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
            {rows.map((template) => {
              const isSelected = template._id === selectedId;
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
                    className="py-3 pr-4 pl-5 font-medium sm:pl-6"
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(template._id)}
                      aria-pressed={isSelected}
                      className="outline-none focus-visible:underline"
                    >
                      <Highlight
                        text={template.group?.major ?? "Unknown"}
                        search={search}
                      />
                    </button>
                  </th>
                  <td className="px-4 py-3">{template.group?.semester}</td>
                  <td className="px-4 py-3">{template.group?.groupNumber}</td>
                  <td className="px-4 py-3">
                    <Highlight
                      text={template.templateIdentifier}
                      search={search}
                    />
                  </td>
                  <td className="px-4 py-3">{template.entries.length}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground">
                      {template.publicationStatus === "PUBLISHED"
                        ? "Published"
                        : "Unpublished"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={getEditHref(template._id)}
                      onClick={(event) => event.stopPropagation()}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Edit
                      <span className="sr-only">
                        {" "}
                        template {template.templateIdentifier}
                        {template.group && ` of ${groupLabel(template.group)}`}
                      </span>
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

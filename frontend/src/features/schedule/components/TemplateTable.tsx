import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { StatusPill } from "@/components/StatusPill";

import type { ScheduleTemplate } from "../types";

interface TemplateTableProps {
  templates: readonly ScheduleTemplate[];
  /** Builds the edit link for a template. */
  getEditHref: (templateId: string) => string;
}

export function TemplateTable({ templates, getEditHref }: TemplateTableProps) {
  const columns: DataTableColumn<ScheduleTemplate>[] = [
    {
      key: "major",
      header: "Major",
      isRowHeader: true,
      className: "font-medium",
      cell: (template) => template.major,
    },
    {
      key: "semester",
      header: "Semester",
      cell: (template) => template.semester,
    },
    { key: "group", header: "Group", cell: (template) => template.groupNumber },
    {
      key: "courses",
      header: "Courses",
      cell: (template) => template.entries.length,
    },
    {
      key: "status",
      header: "Status",
      isCardAside: true,
      cell: (template) => (
        <StatusPill>
          {template.publicationStatus === "PUBLISHED"
            ? "Published"
            : "Unpublished"}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (template) => (
        <Link
          to={getEditHref(template._id)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Edit
          <span className="sr-only">
            {" "}
            {template.major} semester {template.semester} group{" "}
            {template.groupNumber}
          </span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="Standard schedule templates for the current term"
      columns={columns}
      rows={templates}
      getRowKey={(template) => template._id}
      minWidthClass="min-w-[36rem]"
    />
  );
}

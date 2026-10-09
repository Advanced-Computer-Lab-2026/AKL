import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { StatusPill } from "@/components/StatusPill";

import type { CourseOffering, PublicationStatus } from "../types";

const STATUS_TONE = {
  PUBLISHED: "active",
  UNPUBLISHED: "muted",
} as const satisfies Record<PublicationStatus, "active" | "muted">;

interface CourseOfferingListProps {
  offerings: readonly CourseOffering[];
  getEditHref: (offeringId: string) => string;
}

export function CourseOfferingList({ offerings, getEditHref }: CourseOfferingListProps) {
  const columns: DataTableColumn<CourseOffering>[] = [
    {
      key: "course",
      header: "Course",
      isRowHeader: true,
      cell: (o) => `${o.course.code} - ${o.course.name}`,
    },
    {
      key: "instructors",
      header: "Instructors",
      cell: (o) => o.instructors.map(i => i.fullName).join(", ") || "-",
    },
    {
      key: "groups",
      header: "Eligible Groups",
      cell: (o) => {
        if (!o.eligibleGroups || o.eligibleGroups.length === 0) return "-";
        const labels = new Set<string>();
        const sorted = [...o.eligibleGroups].sort((a, b) => a.semester - b.semester);
        for (const g of sorted) {
          if (g.semester < 5) {
            labels.add(`Semester ${g.semester}`);
          } else {
            labels.add(`${g.major} S${g.semester}`);
          }
        }
        return Array.from(labels).join(", ");
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (o) => (
        <StatusPill tone={STATUS_TONE[o.publicationStatus]}>
          {o.publicationStatus}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (o) => (
        <Link
          to={getEditHref(o.id || (o as unknown as Record<string, string>)._id)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Edit
          <span className="sr-only"> {o.course.code} offering</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="Course offerings for the selected term"
      columns={columns}
      rows={offerings}
      getRowKey={(o) => o.id}
    />
  );
}

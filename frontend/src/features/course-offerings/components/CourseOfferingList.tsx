import { Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/StatusPill";

import { getCourseHours } from "../curriculumHours";
import { PUBLICATION_STATUS_LABEL } from "../labels";
import type { CourseOffering, PublicationStatus } from "../types";

const STATUS_TONE = {
  PUBLISHED: "on",
  UNPUBLISHED: "off",
} as const satisfies Record<PublicationStatus, "on" | "off">;

interface CourseOfferingListProps {
  offerings: readonly CourseOffering[];
  getEditHref: (offeringId: string) => string;
  onView: (offering: CourseOffering) => void;
  onDelete: (offering: CourseOffering) => void;
}

export function CourseOfferingList({
  offerings,
  getEditHref,
  onView,
  onDelete,
}: CourseOfferingListProps) {
  const columns: DataTableColumn<CourseOffering>[] = [
    {
      key: "course",
      header: "Course",
      isRowHeader: true,
      className: "w-[24%]",
      cell: (o) => (
        <button
          type="button"
          onClick={() => onView(o)}
          className="text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline block truncate max-w-full"
        >
          <span className="font-mono">{o.course.code}</span>
          <span className="ml-2 font-normal text-muted-foreground">
            {o.course.name}
          </span>
          <span className="sr-only"> view offering details</span>
        </button>
      ),
    },
    {
      key: "lectureHours",
      header: "Lecture Hours",
      className: "w-[12%] text-center whitespace-nowrap pl-2",
      cell: (o) => {
        const h = getCourseHours(
          o.course?.code,
          o.course?.totalHours,
          o.course,
        );
        return (
          <span className="text-sm font-mono font-medium text-foreground">
            {h.lectureHours}h
          </span>
        );
      },
    },
    {
      key: "tutorialHours",
      header: "Tutorial Hours",
      className: "w-[13%] text-center whitespace-nowrap",
      cell: (o) => {
        const h = getCourseHours(
          o.course?.code,
          o.course?.totalHours,
          o.course,
        );
        return (
          <span className="text-sm font-mono font-medium text-foreground">
            {h.tutorialHours}h
          </span>
        );
      },
    },
    {
      key: "labHours",
      header: "Lab Hours",
      className: "w-[10%] text-center whitespace-nowrap",
      cell: (o) => {
        const h = getCourseHours(
          o.course?.code,
          o.course?.totalHours,
          o.course,
        );
        return (
          <span className="text-sm font-mono font-medium text-foreground">
            {h.labHours}h
          </span>
        );
      },
    },
    {
      key: "groups",
      header: "Eligible Cohorts",
      className: "w-[15%]",
      cell: (o) => {
        if (!o.eligibleGroups || o.eligibleGroups.length === 0) return "-";
        const labels = new Set<string>();
        const sorted = [...o.eligibleGroups].sort(
          (a, b) => a.semester - b.semester,
        );
        for (const g of sorted) {
          if (g.semester < 5) {
            labels.add(`Semester ${g.semester}`);
          } else {
            labels.add(`${g.major} S${g.semester}`);
          }
        }
        const text = Array.from(labels).join(", ");
        return (
          <span className="line-clamp-2 text-sm text-foreground" title={text}>
            {text}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      className: "w-[12%] whitespace-nowrap",
      cell: (o) => (
        <StatusPill tone={STATUS_TONE[o.publicationStatus]}>
          {PUBLICATION_STATUS_LABEL[o.publicationStatus] || o.publicationStatus}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "w-[14%] text-right whitespace-nowrap",
      cell: (o) => {
        const id = o.id || (o as unknown as Record<string, string>)._id;
        return (
          <div className="flex items-center justify-end gap-3 text-sm">
            <button
              type="button"
              onClick={() => onView(o)}
              className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:underline"
            >
              View details
              <span className="sr-only"> for {o.course.code} offering</span>
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Edit"
              render={<Link to={getEditHref(id)} />}
            >
              <Pencil />
              <span className="sr-only">Edit {o.course.code} offering</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Delete"
              className="text-destructive"
              onClick={() => onDelete(o)}
            >
              <Trash2 />
              <span className="sr-only">Delete {o.course.code} offering</span>
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      caption="Course offerings for the selected term"
      columns={columns}
      rows={offerings}
      getRowKey={(o) => o.id || (o as unknown as Record<string, string>)._id}
      tableFixed
      minWidthClass="min-w-[50rem]"
    />
  );
}

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Pagination } from "@/components/Pagination";
import { useClientPagination } from "@/hooks/useClientPagination";
import { ListPanel } from "@/components/ListPanel";
import { StatusPill } from "@/components/StatusPill";

import type { ImportPlan } from "../api";

type PlannedCourse = ImportPlan["courses"][number];

const COLUMNS: readonly DataTableColumn<PlannedCourse>[] = [
  {
    key: "code",
    header: "Course code",
    isRowHeader: true,
    cell: (course) => (
      <span className="font-semibold whitespace-nowrap">
        {course.courseCode}
      </span>
    ),
  },
  {
    key: "action",
    header: "Will be",
    isCardAside: true,
    cell: (course) =>
      course.action === "CREATED" ? (
        <StatusPill tone="active">Created</StatusPill>
      ) : (
        <StatusPill>Updated</StatusPill>
      ),
  },
  {
    key: "majors",
    header: "Majors",
    cell: (course) => course.majors.join(", "),
  },
  {
    key: "semester",
    header: "Semester",
    className: "tabular-nums",
    cell: (course) => course.recommendedSemester,
  },
  {
    key: "row",
    header: "Line",
    className: "tabular-nums text-muted-foreground",
    cell: (course) => course.row,
  },
];

interface ImportPlanTableProps {
  plan: ImportPlan;
  title: string;
}

/** Each course in the file and whether it is (or will be) created or updated. */
export function ImportPlanTable({ plan, title }: ImportPlanTableProps) {
  const { pageItems, meta, setPage, setPageSize } = useClientPagination(
    plan.courses,
  );
  return (
    <ListPanel
      title={title}
      description={`${plan.totalRows} ${plan.totalRows === 1 ? "course" : "courses"}: ${plan.created} new, ${plan.updated} ${plan.updated === 1 ? "update" : "updates"}`}
    >
      <DataTable
        caption={title}
        columns={COLUMNS}
        rows={pageItems}
        getRowKey={(course) => String(course.row)}
      />
      <div className="px-5 pb-5">
        <Pagination
          meta={meta}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </ListPanel>
  );
}

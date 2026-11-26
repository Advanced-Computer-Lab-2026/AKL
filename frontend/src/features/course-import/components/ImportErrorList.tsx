import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Pagination } from "@/components/Pagination";
import { StatusPill } from "@/components/StatusPill";
import { useClientPagination } from "@/hooks/useClientPagination";
import { ListPanel } from "@/components/ListPanel";

import type { ImportErrors, RowError } from "../api";

const MISSING_PREREQ_PATTERN = /^Prerequisite "([^"]+)"\s*(.*)$/;

const ROW_COLUMNS: readonly DataTableColumn<RowError>[] = [
  {
    key: "row",
    header: "Line",
    isRowHeader: true,
    className: "tabular-nums",
    cell: (error) => `Line ${error.row}`,
  },
  {
    key: "column",
    header: "Column",
    isCardAside: true,
    cell: (error) => <code>{error.column}</code>,
  },
  {
    key: "value",
    header: "Value",
    cell: (error) =>
      error.value ? (
        <code className="break-all">{error.value}</code>
      ) : (
        <span className="text-muted-foreground">Empty</span>
      ),
  },
  {
    key: "message",
    header: "Problem",
    cell: (error) => {
      const match = MISSING_PREREQ_PATTERN.exec(error.message);
      if (!match) return error.message;
      const [, prerequisiteCode, rest] = match;
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span>Prerequisite</span>
          <StatusPill className="px-2.5 py-0.5 tabular-nums">
            {prerequisiteCode}
          </StatusPill>
          <span>{rest}</span>
        </span>
      );
    },
  },
];

interface ImportErrorListProps {
  errors: ImportErrors;
}

/** Missing/unknown columns, then every row-level error with its line. */
export function ImportErrorList({ errors }: ImportErrorListProps) {
  const { columnErrors, rowErrors } = errors;
  const { pageItems, meta, setPage, setPageSize } =
    useClientPagination(rowErrors);

  return (
    <div className="flex flex-col gap-4">
      {columnErrors.length > 0 && (
        <ListPanel
          title="Column problems"
          description={`${columnErrors.length} ${columnErrors.length === 1 ? "problem" : "problems"} in the header row`}
        >
          <ul className="flex flex-col gap-1 px-5 pb-5">
            {columnErrors.map((error) => (
              <li key={`${error.column}-${error.message}`}>{error.message}</li>
            ))}
          </ul>
        </ListPanel>
      )}

      {rowErrors.length > 0 && (
        <ListPanel
          title="Row problems"
          description={`${rowErrors.length} ${rowErrors.length === 1 ? "problem" : "problems"}`}
        >
          <DataTable
            caption="Problems in the file, by line"
            columns={ROW_COLUMNS}
            rows={pageItems}
            getRowKey={(error) =>
              `${error.row}-${error.column}-${error.message}`
            }
            minWidthClass="min-w-[44rem]"
          />
          <div className="px-5 pb-5">
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </ListPanel>
      )}
    </div>
  );
}

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import type { PageMeta } from "@/lib/api";
import { PAGE_SIZE_OPTIONS } from "@/lib/pagination";

interface PaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

/** Previous/next controls with a "Showing x-y of z" summary. */
export function Pagination({
  meta,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const { page, limit, total } = meta;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground"
    >
      <p aria-live="polite" className="tabular-nums">
        {first}-{last} of {total}
      </p>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select
            aria-label="Rows per page"
            value={limit}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="h-7 w-auto gap-1 rounded-md px-2 text-xs text-foreground"
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <span className="min-w-12 text-center whitespace-nowrap tabular-nums">
            {page} / {pageCount}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Next page"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  );
}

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

/** Previous/next controls with a "Showing x–y of z" summary. */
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
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm"
    >
      <div className="flex items-center gap-3 text-muted-foreground">
        <p aria-live="polite">
          {first}–{last} of {total}
        </p>
        <label className="flex items-center gap-2">
          <span className="sr-only">Rows per page</span>
          <Select
            aria-label="Rows per page"
            value={limit}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="h-9 w-auto rounded-md border border-input bg-card px-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} / page
              </option>
            ))}
          </Select>
        </label>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="px-1 whitespace-nowrap">
          {page} / {pageCount}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { formatShortDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import type { NeedsYouItem } from "../types";
import { FROM_DASHBOARD } from "@/lib/dashboardOrigin";

interface DueSoonListProps {
  items: NeedsYouItem[];
}

/** The draft's task rows: a box, what to do, and when it is due. */
export function DueSoonList({ items }: DueSoonListProps) {
  if (items.length === 0) {
    return (
      <ListEmptyState
        icon={CheckCircle2}
        message="Nothing is due right now."
        className="m-0"
      />
    );
  }
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item, index) => (
        <li key={item.id}>
          <Link
            to={item.href}
            state={FROM_DASHBOARD}
            className="flex items-center gap-3 rounded-control py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-sm border border-foreground/40"
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">{item.title}</span>
              <span className="text-xs text-muted-foreground">
                {item.detail}
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                index === 0
                  ? "bg-pill-urgent text-pill-urgent-foreground"
                  : "bg-pill text-pill-foreground",
              )}
            >
              {item.deadline ? formatShortDate(item.deadline) : "Pending"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

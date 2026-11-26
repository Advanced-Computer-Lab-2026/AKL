import { StatusPill } from "@/components/StatusPill";

import { formatEgp } from "../requestRules";
import type { Item } from "../types";

interface CostBreakdownProps {
  items: readonly Item[];
  totalCents: number;
}

/**
 * #88: each course with its credit hours, price per hour and subtotal, then
 * the total, as a short list rather than a table.
 */
export function CostBreakdown({ items, totalCents }: CostBreakdownProps) {
  return (
    <section
      aria-label="Courses and cost"
      className="flex h-full flex-col gap-2"
    >
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.course}
            className="flex items-start justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{item.code}</span>
                {item.repeated && (
                  <StatusPill tone="muted">Repeated</StatusPill>
                )}
              </p>
              <p className="truncate text-muted-foreground">{item.name}</p>
            </div>
            <div className="shrink-0 text-end tabular-nums">
              <p>{formatEgp(item.amountCents)}</p>
              <p className="text-muted-foreground">
                {item.hours} h × {formatEgp(item.rateCents)}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {/* At the bottom, level with the settlement beside it. */}
      <p className="mt-auto flex justify-between gap-3 border-t border-border pt-2 font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatEgp(totalCents)}</span>
      </p>
    </section>
  );
}

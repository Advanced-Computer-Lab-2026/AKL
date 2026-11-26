import { Check, ChevronDown, X } from "lucide-react";
import * as React from "react";

import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Rows shown before "Show more". */
const COLLAPSED_COUNT = 5;

export interface RequirementItem {
  code: string;
  name: string | null;
  isComplete: boolean;
  /** A few words after the name, e.g. "failed". */
  note?: string;
}

interface RequirementListProps {
  items: readonly RequirementItem[];
}

/**
 * Courses with a tick when complete and a cross when not, and no headings. A
 * long list shows its first rows and a button for the rest.
 */
export function RequirementList({ items }: RequirementListProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const hiddenCount = items.length - COLLAPSED_COUNT;
  const shown = isExpanded ? items : items.slice(0, COLLAPSED_COUNT);

  return (
    <div className="flex flex-col gap-1.5">
      <ul className="flex flex-col gap-1.5 text-sm">
        {shown.map((item) => (
          <li key={item.code} className="flex items-start gap-2">
            {item.isComplete ? (
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <X
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-destructive"
              />
            )}
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <span className="sr-only">
                {item.isComplete ? "Complete: " : "Not complete: "}
              </span>
              <StatusPill className="px-2.5 py-0.5 tabular-nums">
                {item.code}
              </StatusPill>
              {item.name && (
                <span className="text-muted-foreground">{item.name}</span>
              )}
              {item.note && (
                <span className="text-muted-foreground">· {item.note}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 self-start"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((current) => !current)}
        >
          {isExpanded ? "Show fewer" : `Show ${hiddenCount} more`}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "transition-transform motion-reduce:transition-none",
              isExpanded && "rotate-180",
            )}
          />
        </Button>
      )}
    </div>
  );
}

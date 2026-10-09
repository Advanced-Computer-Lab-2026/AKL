import { ChevronDown, ChevronUp } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

export interface DraftContextTab {
  id: string;
  label: string;
  content: React.ReactNode;
}

interface DraftContextPanelProps {
  /** Accessible name for the tab list, e.g. "About this student". */
  label: string;
  tabs: readonly DraftContextTab[];
}

/**
 * Information the advisor needs while building a draft (the student's
 * preferences, their mandatory courses), as tabs above the course picker.
 * Collapsible, and capped in height so the picker and week stay usable.
 * Every button is type="button": this sits inside the draft <form>.
 */
export function DraftContextPanel({ label, tabs }: DraftContextPanelProps) {
  const [activeId, setActiveId] = React.useState(tabs[0]?.id);
  const [isOpen, setIsOpen] = React.useState(true);
  const baseId = React.useId();
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <section
      aria-label={label}
      className="shrink-0 rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-3">
        <div role="tablist" aria-label={label} className="flex gap-1">
          {tabs.map((tab) => {
            const isActive = isOpen && tab.id === active.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`${baseId}-panel`}
                onClick={() => {
                  setActiveId(tab.id);
                  setIsOpen(true);
                }}
                className={cn(
                  "-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${baseId}-panel`}
          onClick={() => setIsOpen((open) => !open)}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {isOpen ? "Hide" : "Show"}
          {isOpen ? (
            <ChevronUp aria-hidden="true" className="size-4" />
          ) : (
            <ChevronDown aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>

      {isOpen && active && (
        <div
          id={`${baseId}-panel`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${active.id}`}
          className="max-h-[40svh] overflow-auto p-4"
        >
          {active.content}
        </div>
      )}
    </section>
  );
}

import { ArrowUpRight, MessageCircle, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

import type { QuickAction } from "../activity";
import { revealDelay } from "../reveal";

interface QuickActionsProps {
  actions: readonly QuickAction[];
  /** False while the actions are only the user's first pages, before any history. */
  fromActivity: boolean;
  isThinking: boolean;
  onOpen: (to: string) => void;
  onAsk: (question: string) => void;
  className?: string;
}

/** "Smart quick actions" on No'ta's stage, above his head. */
export function QuickActions({
  actions,
  fromActivity,
  isThinking,
  onOpen,
  onAsk,
  className,
}: QuickActionsProps) {
  if (actions.length === 0) return null;

  return (
    <nav
      aria-label="Smart quick actions"
      style={revealDelay(200)}
      className={cn(
        "notta-reveal flex min-h-0 flex-col gap-2 overflow-y-auto px-3 pt-4 text-(--notta-stage-foreground)",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        <p className="flex items-center gap-1 text-xs font-semibold tracking-wide uppercase">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Quick actions
        </p>
        <p className="text-xs opacity-70">
          {fromActivity ? "What you do most" : "Places to start"}
        </p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {actions.map((action) => {
          const isAsk = action.kind === "ask";
          const Icon = isAsk ? MessageCircle : ArrowUpRight;
          return (
            <li key={`${action.kind}:${isAsk ? action.question : action.to}`}>
              <button
                type="button"
                disabled={isAsk && isThinking}
                title={isAsk ? `Ask again: ${action.question}` : `Open ${action.label}`}
                onClick={() => (isAsk ? onAsk(action.question) : onOpen(action.to))}
                className="flex w-full cursor-pointer items-start gap-1.5 rounded-control border border-(--notta-stage-foreground)/20 px-2 py-1.5 text-start text-xs font-semibold transition-colors outline-none hover:bg-(--notta-stage-foreground)/10 focus-visible:ring-3 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Icon className="mt-0.5 size-3.5 shrink-0 opacity-75" aria-hidden="true" />
                <span className="line-clamp-2">
                  {isAsk ? `“${action.label}”` : action.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

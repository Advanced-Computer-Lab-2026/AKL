import type * as React from "react";
import { ArrowLeft } from "lucide-react";

import { TransitionLink } from "@/components/TransitionLink";
import { withRememberedQuery } from "@/lib/listMemory";

const CLASS =
  "inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground";

interface BackLinkProps {
  /** Route to link to; omit and pass `onClick` to go back in history instead. */
  to?: string;
  onClick?: () => void;
  children?: React.ReactNode;
}

/** The plain "← Back" link every page uses. */
export function BackLink({ to, onClick, children = "Back" }: BackLinkProps) {
  const content = (
    <>
      <ArrowLeft className="size-4" aria-hidden /> {children}
    </>
  );
  return to ? (
    // Back to a list returns to it as it was left: same search and filters.
    <TransitionLink to={withRememberedQuery(to)} className={CLASS}>
      {content}
    </TransitionLink>
  ) : (
    <button type="button" onClick={onClick} className={CLASS}>
      {content}
    </button>
  );
}

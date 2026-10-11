import type * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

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
    <Link to={to} className={CLASS}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={CLASS}>
      {content}
    </button>
  );
}

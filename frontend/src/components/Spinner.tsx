import { Loader2 } from "lucide-react";

/** For buttons and short actions; content that is loading uses IconLoader. */
export function Spinner() {
  return <Loader2 aria-hidden="true" className="size-4 animate-spin" />;
}

import type * as React from "react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

interface ResourceContentProps<T> {
  state: ResourceState<T>;
  /** Shown as "Try again" under the error. Omit to hide the button. */
  onRetry?: () => void;
  /** What is loading, e.g. "Loading terms". */
  loadingLabel: string;
  /** Renders the loaded data. */
  children: (data: T) => React.ReactNode;
}

/** Renders the loading and error states of a resource, and its data once ready. */
export function ResourceContent<T>({
  state,
  onRetry,
  loadingLabel,
  children,
}: ResourceContentProps<T>) {
  if (state.status === "loading") {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner />
        {loadingLabel}…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{state.message}</Alert>
        {onRetry && (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  return <>{children(state.data)}</>;
}
